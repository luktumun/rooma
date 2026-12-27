export type PropertyKind = "Flat" | "Room";

export type Property = {
  id: string;
  title: string;
  kind: PropertyKind;
  price: number;
  location: string;
  address: string;
  bedrooms: number;
  bathrooms: number;
  area: number;
  image: string;
  description: string;
  amenities: string[];
  furnished: boolean;
  createdAt?: string;
};

export const demoProperties: Property[] = [
  {
    id: "demo-1",
    title: "Sunlit apartment with a city view",
    kind: "Flat",
    price: 24500,
    location: "Bandra West, Mumbai",
    address: "Hill Road, Bandra West",
    bedrooms: 2,
    bathrooms: 2,
    area: 980,
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1000&q=85",
    description: "A bright, thoughtfully designed home close to cafes, the station, and everything Bandra has to offer.",
    amenities: ["Balcony", "Lift", "Security"],
    furnished: true
  },
  {
    id: "demo-2",
    title: "Quiet private room in a friendly home",
    kind: "Room",
    price: 12000,
    location: "Indiranagar, Bengaluru",
    address: "100 Feet Road, Indiranagar",
    bedrooms: 1,
    bathrooms: 1,
    area: 220,
    image: "https://images.unsplash.com/photo-1616594039964-ae9021a400a0?auto=format&fit=crop&w=1000&q=85",
    description: "A peaceful furnished room with a welcoming shared kitchen and an easy commute to nearby offices.",
    amenities: ["Wi-Fi", "Kitchen", "Laundry"],
    furnished: true
  },
  {
    id: "demo-3",
    title: "Minimal 1 BHK near the park",
    kind: "Flat",
    price: 18500,
    location: "Baner, Pune",
    address: "Baner Road, Pune",
    bedrooms: 1,
    bathrooms: 1,
    area: 640,
    image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1000&q=85",
    description: "A calm, airy apartment with a practical layout, great natural light, and a leafy neighborhood feel.",
    amenities: ["Parking", "Gym", "Balcony"],
    furnished: false
  },
  {
    id: "demo-4",
    title: "A cozy room in the heart of the city",
    kind: "Room",
    price: 9500,
    location: "South Delhi, Delhi",
    address: "Greater Kailash II, New Delhi",
    bedrooms: 1,
    bathrooms: 1,
    area: 180,
    image: "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=85",
    description: "A comfortable private room in a well-kept home, moments from metro links, markets, and parks.",
    amenities: ["Wi-Fi", "AC", "Kitchen"],
    furnished: true
  },
  {
    id: "demo-5",
    title: "Warm, spacious home for slow mornings",
    kind: "Flat",
    price: 32000,
    location: "Jubilee Hills, Hyderabad",
    address: "Road No. 36, Jubilee Hills",
    bedrooms: 3,
    bathrooms: 2,
    area: 1280,
    image: "https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1000&q=85",
    description: "An inviting, roomy home with an open living area and a generous balcony in a peaceful location.",
    amenities: ["Balcony", "Parking", "Security"],
    furnished: true
  },
  {
    id: "demo-6",
    title: "Calm shared living, your own space",
    kind: "Room",
    price: 14500,
    location: "Powai, Mumbai",
    address: "Hiranandani Gardens, Powai",
    bedrooms: 1,
    bathrooms: 1,
    area: 240,
    image: "https://images.unsplash.com/photo-1615874694520-474822394e73?auto=format&fit=crop&w=1000&q=85",
    description: "A well-lit room with smart storage in a friendly shared apartment near lakeside paths and transit.",
    amenities: ["Wi-Fi", "Gym", "Laundry"],
    furnished: true
  }
];
