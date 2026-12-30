"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { demoProperties, Property } from "@/lib/properties";

type Modal = "auth" | "listing" | "contact" | null;
type AuthMode = "login" | "signup";

function PinIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>;
}

function HeartIcon({ filled = false }: { filled?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={filled ? "heart-filled" : ""}><path d="M20.8 8.7c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10a4.8 4.8 0 0 1 8.8-2.6 4.8 4.8 0 0 1 8.8 2.6Z" /></svg>;
}

function CloseIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

function formatPrice(price: number) {
  return `₹${price.toLocaleString("en-IN")}`;
}

function googleAuthErrorMessage(error: unknown) {
  const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
    ? error.code
    : typeof error === "string"
      ? error
    : "";
  switch (code) {
    case "auth/unauthorized-domain":
      return "Add this Vercel hostname to Firebase Authentication > Settings > Authorized domains.";
    case "auth/operation-not-allowed":
      return "Enable Google as a sign-in provider in Firebase Authentication.";
    case "auth/popup-blocked":
      return "Your browser blocked the Google sign-in popup. Allow popups and try again.";
    case "auth/popup-closed-by-user":
      return "The Google sign-in popup was closed before finishing.";
    case "auth/network-request-failed":
      return "Google sign-in could not reach Firebase. Check your connection and try again.";
    case "auth/account-exists-with-different-credential":
      return "An account already exists with this email. Sign in with your original method, then try Google sign-in again.";
    case "auth/user-disabled":
      return "This account has been disabled.";
    case "auth/web-storage-unsupported":
      return "Google sign-in requires browser storage. Enable cookies or switch to a supported browser.";
    case "auth/invalid-credential":
      return "Firebase rejected the Google sign-in credential. Verify the Firebase web configuration.";
    default:
      return error instanceof Error ? error.message : "Google sign-in failed.";
  }
}

export default function Home() {
  const router = useRouter();
  const { user, configured, authError, signIn, signUp, signInWithGoogle, clearAuthError, logOut } = useAuth();
  const [properties, setProperties] = useState<Property[]>(demoProperties);
  const [usingDemo, setUsingDemo] = useState(true);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState("Any place");
  const [budget, setBudget] = useState("Any budget");
  const [modal, setModal] = useState<Modal>(null);
  const [authMode, setAuthMode] = useState<AuthMode>("login");
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [coverImage, setCoverImage] = useState("");
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/properties")
      .then(async (response) => {
        if (!response.ok) throw new Error("Database unavailable");
        return response.json() as Promise<Property[]>;
      })
      .then((data) => {
        if (!active || !Array.isArray(data)) return;
        if (data.length) {
          setProperties(data);
          setUsingDemo(false);
        }
      })
      .catch(() => {
        if (active) setUsingDemo(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!authError) return;
    setNotice(googleAuthErrorMessage(authError));
    clearAuthError();
  }, [authError, clearAuthError]);

  useEffect(() => {
    if (!user || modal !== "auth") return;
    setModal(null);
    router.replace("/dashboard?welcome=1");
  }, [user, modal, router]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("list") === "1") {
      setModal("listing");
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const visibleProperties = useMemo(() => {
    const term = search.trim().toLowerCase();
    const max = budget === "Under ₹15,000" ? 15000 : budget === "₹15,000 – ₹25,000" ? 25000 : Infinity;
    return properties.filter((property) => {
      const matchesSearch = !term || `${property.title} ${property.location} ${property.address}`.toLowerCase().includes(term);
      const matchesKind = kind === "Any place" || property.kind === kind;
      return matchesSearch && matchesKind && property.price <= max;
    });
  }, [properties, search, kind, budget]);

  function openContact(property: Property) {
    setSelectedProperty(property);
    setModal("contact");
  }

  function toggleFavorite(id: string) {
    setFavorites((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") || "");
    const password = String(form.get("password") || "");
    setAuthBusy(true);
    try {
      if (authMode === "signup") await signUp(email, password);
      else await signIn(email, password);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "We couldn't sign you in.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleGoogleSignIn() {
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (error) {
      setNotice(googleAuthErrorMessage(error));
    } finally {
      setAuthBusy(false);
    }
  }

  function openListing() {
    setNotice("");
    setCoverImage("");
    setPhotoError("");
    setModal("listing");
  }

  async function uploadCoverPhoto(file: File | undefined) {
    if (!file) return;
    if (!user) {
      setPhotoError("Sign in before uploading a cover photo.");
      return;
    }
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setPhotoError("Choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Choose an image smaller than 5 MB.");
      return;
    }

    setPhotoBusy(true);
    setPhotoError("");
    try {
      const token = await user.getIdToken();
      const payload = new FormData();
      payload.append("file", file);
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: payload
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Photo upload failed.");
      setCoverImage(result.url as string);
    } catch (error) {
      setPhotoError(error instanceof Error ? error.message : "Photo upload failed.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function submitListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!coverImage) {
      setPhotoError("Upload a cover photo before publishing.");
      return;
    }
    if (!user) {
      setAuthMode("login");
      setModal("auth");
      return;
    }
    const form = new FormData(event.currentTarget);
    const body = {
      title: form.get("title"),
      kind: form.get("kind"),
      price: Number(form.get("price")),
      location: form.get("location"),
      address: form.get("address"),
      bedrooms: Number(form.get("bedrooms")),
      bathrooms: Number(form.get("bathrooms")),
      area: Number(form.get("area")),
      image: coverImage,
      description: form.get("description"),
      amenities: String(form.get("amenities") || "").split(",").map((item) => item.trim()).filter(Boolean),
      furnished: form.get("furnished") === "on"
    };
    try {
      const token = await user.getIdToken();
      const response = await fetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Couldn't publish your place.");
      setProperties((current) => [result as Property, ...current.filter((item) => !item.id.startsWith("demo-"))]);
      setUsingDemo(false);
      setModal(null);
      setCoverImage("");
      setNotice("Your place is live. Thanks for sharing it with Rooma!");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Couldn't publish your place.");
    }
  }

  async function submitContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedProperty) return;
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          email: form.get("email"),
          message: form.get("message"),
          propertyTitle: selectedProperty.title
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "We couldn't send your message.");
      setModal(null);
      setNotice("Message sent. The host will be in touch soon.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "We couldn't send your message.");
    }
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Rooma home"><Image className="brand-image" src="/rooma-logo.png" alt="Rooma" width={92} height={77} priority /></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#homes">Find a place</a>
          <a href="#how">How it works</a>
        </nav>
        <div className="top-actions">
          {user ? (
            <div className="signed-in">
              <span className="user-avatar">{(user.displayName || user.email || "R").charAt(0).toUpperCase()}</span>
              <span className="user-name">{user.displayName || user.email}</span>
              <button className="text-button" onClick={() => router.push("/dashboard")}>Dashboard</button>
              <button className="text-button" onClick={() => void logOut()}>Log out</button>
            </div>
          ) : <button className="text-button login-button" onClick={() => { setAuthMode("login"); setModal("auth"); }}>Log in</button>}
          <button className="button button-dark button-small" onClick={openListing}>List your place <span aria-hidden="true">↗</span></button>
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot" /> A little more you, in every place</div>
          <h1>Find a place<br />that feels like <em>yours.</em></h1>
          <p className="hero-description">Thoughtful flats and rooms, in neighborhoods you’ll love calling home.</p>
          <form className="search-panel" onSubmit={(event) => { event.preventDefault(); document.getElementById("homes")?.scrollIntoView({ behavior: "smooth" }); }}>
            <label className="search-field location-field">
              <span className="field-icon"><PinIcon /></span>
              <span className="field-content"><span className="field-label">Where to?</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="City, area or neighborhood" aria-label="Search locations" /></span>
            </label>
            <label className="search-field select-field">
              <span className="field-content"><span className="field-label">I’m looking for</span>
                <select value={kind} onChange={(event) => setKind(event.target.value)} aria-label="Property type">
                  <option>Any place</option><option>Flat</option><option>Room</option>
                </select></span>
            </label>
            <label className="search-field select-field budget-field">
              <span className="field-content"><span className="field-label">Monthly budget</span>
                <select value={budget} onChange={(event) => setBudget(event.target.value)} aria-label="Monthly budget">
                  <option>Any budget</option><option>Under ₹15,000</option><option>₹15,000 – ₹25,000</option>
                </select></span>
            </label>
            <button type="submit" className="search-button" aria-label="Search homes"><span>⌕</span></button>
          </form>
          <div className="hero-footnote"><span className="tiny-spark">✳</span> A better way to find your next chapter</div>
        </div>
        <div className="hero-visual">
          <div className="hero-photo" role="img" aria-label="Warm, sunlit living room" />
          <div className="photo-caption"><span className="caption-pin"><PinIcon /></span><span><strong>Somewhere good</strong><small>Andheri West, Mumbai</small></span><span className="caption-arrow">↗</span></div>
          <div className="hero-sticker"><span className="sticker-star">✳</span><span>Find your<br />kind of place.</span></div>
          <div className="hero-image-index">01 <span /> 04</div>
        </div>
      </section>

      <div className="city-strip" aria-label="Popular cities">
        <span className="strip-label">A few favorite cities</span>
        {["Mumbai", "Bengaluru", "Pune", "Delhi", "Hyderabad"].map((city) =>
          <button key={city} onClick={() => { setSearch(city); document.getElementById("homes")?.scrollIntoView({ behavior: "smooth" }); }}>{city}<span>↗</span></button>
        )}
      </div>

      <section id="homes" className="homes-section">
        <div className="section-heading">
          <div><div className="eyebrow section-eyebrow">Good places, good people</div><h2>Places to feel <em>at home.</em></h2></div>
          <a className="view-all" href="#homes">Explore all places <span>↗</span></a>
        </div>
        <div className="listing-toolbar">
          <p>{visibleProperties.length} lovely {visibleProperties.length === 1 ? "place" : "places"} to explore{search ? ` near ${search}` : ""}</p>
          <div className="filter-pills">
            {["Any place", "Flat", "Room"].map((item) =>
              <button key={item} className={kind === item ? "filter-pill active" : "filter-pill"} onClick={() => setKind(item)}>{item === "Any place" ? "All places" : `${item}s`}</button>
            )}
          </div>
        </div>
        {usingDemo && <p className="demo-note">A little inspiration while we get your live listings ready.</p>}
        {visibleProperties.length ? (
          <div className="property-grid">
            {visibleProperties.map((property, index) => (
              <article className="property-card" key={property.id}>
                <button className="property-image" style={{ backgroundImage: `url("${property.image}")` }} onClick={() => openContact(property)} aria-label={`Ask about ${property.title}`}>
                  <span className={`property-tag ${index === 0 ? "tag-warm" : ""}`}>{property.kind === "Flat" ? "A whole place" : "A room of your own"}</span>
                  <span className="property-number">0{index + 1}</span>
                </button>
                <button className={`favorite-button ${favorites.includes(property.id) ? "is-favorite" : ""}`} onClick={() => toggleFavorite(property.id)} aria-label={favorites.includes(property.id) ? "Remove from saved places" : "Save this place"}>
                  <HeartIcon filled={favorites.includes(property.id)} />
                </button>
                <div className="property-info">
                  <div className="property-place"><PinIcon /><span>{property.location}</span></div>
                  <h3>{property.title}</h3>
                  {property.description && <p className="property-description">{property.description}</p>}
                  <div className="property-details"><span>{property.bedrooms} bed</span><i /> <span>{property.bathrooms} bath</span><i /> <span>{property.area} sq ft</span></div>
                  <div className="property-bottom"><span className="property-price">{formatPrice(property.price)}<small> / month</small></span><button onClick={() => openContact(property)} className="card-arrow" aria-label={`Contact about ${property.title}`}>↗</button></div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state"><span>⌕</span><h3>No places found just yet.</h3><p>Try a nearby area or change your filters to see more homes.</p><button className="button button-outline" onClick={() => { setSearch(""); setKind("Any place"); setBudget("Any budget"); }}>Clear filters</button></div>}
        {favorites.length > 0 && <p className="saved-note">♡ {favorites.length} {favorites.length === 1 ? "place" : "places"} saved for this visit</p>}
      </section>

      <section className="manifesto" id="how">
        <div className="manifesto-sun">✳</div>
        <div className="manifesto-copy"><div className="eyebrow">It should feel simple</div><h2>Less scrolling.<br /><em>More settling in.</em></h2></div>
        <div className="manifesto-detail"><p>Finding a home is a feeling, not just a checklist. We bring the right places closer, so you can spend less time searching and more time picturing your life there.</p><button className="manifesto-link" onClick={() => { setNotice("Rooma makes it easier to find and share a place that feels right."); }}>A little more about Rooma <span>↗</span></button></div>
      </section>

      <section className="host-cta">
        <div><div className="eyebrow">Have a place to share?</div><h2>Someone’s next home<br />could be <em>yours.</em></h2></div>
        <button className="button button-light" onClick={openListing}>List your place <span>↗</span></button>
        <span className="cta-flower">✳</span>
      </section>

      <footer className="footer">
        <a className="brand footer-brand" href="#"><Image className="brand-image" src="/rooma-logo.png" alt="Rooma" width={92} height={77} /></a>
        <span>Find your kind of place.</span>
        <span>Made for wherever life takes you. <span className="footer-heart">♥</span></span>
      </footer>

      {notice && <div className="toast" role="status"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss notification"><CloseIcon /></button></div>}

      {modal && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <button className="modal-close" onClick={() => setModal(null)} aria-label="Close dialog"><CloseIcon /></button>
          {modal === "auth" && <div className="modal-content">
            <div className="modal-kicker">Welcome to Rooma</div><h2 id="modal-title">{authMode === "login" ? "Good to have you back." : "Let’s find your place."}</h2>
            <p className="modal-intro">{authMode === "login" ? "Sign in to save places and get in touch with hosts." : "Create an account to find your next home or share a place."}</p>
            {!configured && <div className="config-message">Set NEXT_PUBLIC_FIREBASE_API_KEY, NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, NEXT_PUBLIC_FIREBASE_PROJECT_ID, and NEXT_PUBLIC_FIREBASE_APP_ID in Vercel Project Settings → Environment Variables (or your local <code>.env</code>), then redeploy or restart.</div>}
            <form className="modal-form" onSubmit={submitAuth}>
              <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
              <label>Password<input name="password" type="password" autoComplete={authMode === "login" ? "current-password" : "new-password"} minLength={6} placeholder="At least 6 characters" required /></label>
              <button className="button button-dark modal-submit" disabled={!configured || authBusy}>{authBusy ? "Signing in…" : authMode === "login" ? "Log in" : "Create account"} {!authBusy && <span>↗</span>}</button>
            </form>
            <button className="google-button" disabled={!configured || authBusy} onClick={() => void handleGoogleSignIn()}><span className="google-g">G</span> {authBusy ? "Connecting to Google…" : authMode === "signup" ? "Sign up with Google" : "Continue with Google"}</button>
            <p className="switch-auth">{authMode === "login" ? "New around here?" : "Already have an account?"} <button onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}>{authMode === "login" ? "Create an account" : "Log in"}</button></p>
          </div>}

          {modal === "listing" && <div className="modal-content">
            <div className="modal-kicker">Make room for someone</div><h2 id="modal-title">Share your place.</h2><p className="modal-intro">Tell us a little about your flat or room and add a cover photo.</p>
            {!user && <div className="config-message">{configured ? "You’ll need to sign in before publishing your place." : "Configure Firebase and sign in to publish a place."}<button onClick={() => { setAuthMode("login"); setModal("auth"); }}>Sign in ↗</button></div>}
            <form className="modal-form listing-form" onSubmit={submitListing}>
              <label>Listing title<input name="title" placeholder="A sunny room near the park" required /></label>
              <div className="form-row">
                <label>What are you listing?<select name="kind"><option>Flat</option><option>Room</option></select></label>
                <label>Monthly rent (₹)<input name="price" type="number" min="1" placeholder="18000" required /></label>
              </div>
              <div className="form-row">
                <label>City / neighborhood<input name="location" placeholder="Indiranagar, Bengaluru" required /></label>
                <label>Street / area<input name="address" placeholder="Area or street address" required /></label>
              </div>
              <div className="form-row three-cols">
                <label>Bedrooms<input name="bedrooms" type="number" min="0" defaultValue="1" required /></label>
                <label>Bathrooms<input name="bathrooms" type="number" min="0" defaultValue="1" required /></label>
                <label>Area (sq ft)<input name="area" type="number" min="0" placeholder="650" required /></label>
              </div>
              <label className="photo-upload-label">Cover photo<input type="file" accept="image/jpeg,image/png,image/webp" disabled={!user || photoBusy} onChange={(event) => void uploadCoverPhoto(event.currentTarget.files?.[0])} /><span className="photo-upload-help">JPEG, PNG, or WebP · up to 5 MB · {photoBusy ? "Uploading…" : user ? "Choose a photo from your device" : "Sign in to upload"}</span></label>
              {coverImage && <div className="photo-preview"><div role="img" aria-label="Uploaded cover photo preview" style={{ backgroundImage: `url("${coverImage}")` }} /><button type="button" onClick={() => setCoverImage("")}>Remove photo</button></div>}
              {photoError && <p className="photo-error" role="alert">{photoError}</p>}
              <label>About this place<textarea name="description" rows={3} placeholder="What makes this place special?" required /></label>
              <label>Good-to-knows <span className="label-optional">(comma separated)</span><input name="amenities" placeholder="Balcony, Wi-Fi, Parking" /></label>
              <label className="checkbox-label"><input name="furnished" type="checkbox" /> Furnished</label>
              <button className="button button-dark modal-submit" disabled={!user || !coverImage || photoBusy}>Publish your place <span>↗</span></button>
            </form>
          </div>}

          {modal === "contact" && selectedProperty && <div className="modal-content">
            <div className="modal-kicker">Your next chapter?</div><h2 id="modal-title">Ask about this place.</h2><p className="modal-intro"><strong>{selectedProperty.title}</strong><br />{selectedProperty.location} · {formatPrice(selectedProperty.price)} / month</p>
            <form className="modal-form" onSubmit={submitContact}>
              <label>Your name<input name="name" autoComplete="name" placeholder="Your name" required /></label>
              <label>Email address<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /></label>
              <label>Your message<textarea name="message" rows={4} defaultValue="Hi! I’m interested in this place. Could you share a little more about it?" required /></label>
              <button className="button button-dark modal-submit">Send a note <span>↗</span></button>
            </form>
            <p className="small-privacy">Your details are only used to respond to this inquiry.</p>
          </div>}
        </section>
      </div>}
    </main>
  );
}
