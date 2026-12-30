"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useAuth } from "@/lib/auth-context";
import { Property } from "@/lib/properties";

export default function Dashboard() {
  const { user, ready, authError, clearAuthError, logOut } = useAuth();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState("");
  const [editing, setEditing] = useState<Property | null>(null);
  const [message, setMessage] = useState("");
  const [authTransition, setAuthTransition] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("welcome") !== "1") return;
    setAuthTransition(true);
    window.history.replaceState(null, "", window.location.pathname);
    const timeout = window.setTimeout(() => setAuthTransition(false), 3000);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    if (!authError) return;
    setMessage(`Google sign-in failed: ${authError}`);
    clearAuthError();
  }, [authError, clearAuthError]);

  useEffect(() => {
    if (!ready || !user) {
      if (ready) setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    user.getIdToken()
      .then((token) => fetch("/api/properties/mine", {
        headers: { Authorization: `Bearer ${token}` }
      }))
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Could not load your listings.");
        if (active) setProperties(result as Property[]);
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load your listings.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [ready, user]);

  async function saveListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !user) return;
    setSaving(true);
    setMessage("");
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
      image: editing.image,
      description: form.get("description"),
      amenities: editing.amenities,
      furnished: editing.furnished
    };

    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/properties/${editing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update this listing.");
      setProperties((current) => current.map((property) => property.id === editing.id ? result as Property : property));
      setEditing(null);
      setMessage("Listing updated.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this listing.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteListing(property: Property) {
    if (!user || !window.confirm(`Remove "${property.title}" from your listings?`)) return;
    setDeletingId(property.id);
    setMessage("");
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/properties/${property.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not remove this listing.");
      setProperties((current) => current.filter((item) => item.id !== property.id));
      setMessage("Listing removed.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not remove this listing.");
    } finally {
      setDeletingId("");
    }
  }

  if (!ready || loading || authTransition) {
    return (
      <main className="dashboard-shell">
        <p className="dashboard-loading">
          <span className="dashboard-loading-spinner" aria-hidden="true" />
          {authTransition ? "Finishing sign in…" : "Getting your Rooma dashboard ready…"}
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="dashboard-shell">
        <Link className="brand dashboard-brand" href="/"><Image className="brand-image" src="/rooma-logo.png" alt="Rooma" width={92} height={77} /></Link>
        <section className="dashboard-empty">
          <div className="eyebrow">Your Rooma space</div>
          <h1>Sign in to manage your places.</h1>
          <p>Your listings and host tools will be here once you sign in.</p>
          <Link className="button button-dark" href="/">Back to Rooma <span>↗</span></Link>
        </section>
      </main>
    );
  }

  return (
    <main className="dashboard-shell">
      <header className="dashboard-header">
        <Link className="brand dashboard-brand" href="/"><Image className="brand-image" src="/rooma-logo.png" alt="Rooma" width={92} height={77} /></Link>
        <nav className="dashboard-nav">
          <Link href="/">Explore places</Link>
          <span className="dashboard-user">{user.displayName || user.email}</span>
          <button className="text-button" onClick={() => void logOut()}>Log out</button>
        </nav>
      </header>

      <section className="dashboard-main">
        <div className="dashboard-heading">
          <div>
            <div className="eyebrow">Your Rooma space</div>
            <h1>Good to have you, <em>{user.displayName?.split(" ")[0] || "host"}.</em></h1>
            <p>Keep your places up to date and ready for their next person.</p>
          </div>
          <Link className="button button-dark" href="/?list=1">List a place <span>↗</span></Link>
        </div>

        {message && <div className="dashboard-message" role="status">{message}<button onClick={() => setMessage("")} aria-label="Dismiss message">×</button></div>}

        <div className="dashboard-list-heading">
          <h2>My listings <span>{properties.length}</span></h2>
          <span>Manage the places you’ve shared</span>
        </div>

        {properties.length ? (
          <div className="dashboard-list">
            {properties.map((property) => (
              <article className="dashboard-property" key={property.id}>
                <div className="dashboard-property-image" role="img" aria-label={property.title} style={{ backgroundImage: `url("${property.image}")` }} />
                <div className="dashboard-property-copy">
                  <span className="dashboard-property-kind">{property.kind} · {property.location}</span>
                  <h3>{property.title}</h3>
                  {property.description && <p className="dashboard-property-description">{property.description}</p>}
                  <p>{property.bedrooms} bed · {property.bathrooms} bath · {property.area} sq ft</p>
                  <strong>₹{property.price.toLocaleString("en-IN")} <small>/ month</small></strong>
                </div>
                <div className="dashboard-property-actions">
                  <button className="button button-outline" onClick={() => setEditing(property)}>Edit listing</button>
                  <button className="dashboard-delete" disabled={deletingId === property.id} onClick={() => void deleteListing(property)}>
                    {deletingId === property.id ? "Removing…" : "Remove"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="dashboard-empty dashboard-no-listings">
            <span className="dashboard-empty-mark">✳</span>
            <h2>Your first place starts here.</h2>
            <p>You haven’t published a listing yet. Share a room or flat to find its next person.</p>
            <Link className="button button-dark" href="/?list=1">Share your place <span>↗</span></Link>
          </div>
        )}
      </section>

      {editing && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditing(null); }}>
        <section className="modal dashboard-edit-modal" role="dialog" aria-modal="true" aria-labelledby="edit-listing-title">
          <button className="modal-close" onClick={() => setEditing(null)} aria-label="Close dialog">×</button>
          <div className="modal-content">
            <div className="modal-kicker">Make an update</div>
            <h2 id="edit-listing-title">Edit your listing.</h2>
            <form className="modal-form listing-form" onSubmit={saveListing}>
              <label>Listing title<input name="title" defaultValue={editing.title} required /></label>
              <div className="form-row">
                <label>Type<select name="kind" defaultValue={editing.kind}><option>Flat</option><option>Room</option></select></label>
                <label>Monthly rent (₹)<input name="price" type="number" min="1" defaultValue={editing.price} required /></label>
              </div>
              <div className="form-row">
                <label>City / neighborhood<input name="location" defaultValue={editing.location} required /></label>
                <label>Street / area<input name="address" defaultValue={editing.address} required /></label>
              </div>
              <div className="form-row three-cols">
                <label>Bedrooms<input name="bedrooms" type="number" min="0" defaultValue={editing.bedrooms} required /></label>
                <label>Bathrooms<input name="bathrooms" type="number" min="0" defaultValue={editing.bathrooms} required /></label>
                <label>Area (sq ft)<input name="area" type="number" min="0" defaultValue={editing.area} required /></label>
              </div>
              <label>About this place<textarea name="description" rows={3} defaultValue={editing.description} required /></label>
              <button className="button button-dark modal-submit" disabled={saving}>{saving ? "Saving…" : "Save changes"} {!saving && <span>↗</span>}</button>
            </form>
          </div>
        </section>
      </div>}
    </main>
  );
}
