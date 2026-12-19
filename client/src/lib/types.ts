export type Tone = 'good' | 'warn' | 'bad' | 'neutral';

export interface Boutique {
  id: number; name: string; area: string; city: string; owner_name: string; email: string; phone: string;
  cleaning_partner: string; cleaning_cost: number; markdown_pct: number; fee_pct: number; deposit_pct: number; welcome_note: string;
}

export interface Advice {
  verdict: 'beyond' | 'strong' | 'watch' | 'cooling' | 'markdown' | 'closed';
  label: string; tone: Tone; reasons: string[];
  markdownValue: number; netPerUse: number; recovered: number; usesToBeat: number | null;
  weeksUnsold: number; weeksEnrolled: number; uses: number; interest: number;
}

export type PieceStatus = 'available' | 'reserved' | 'with_client' | 'cleaning' | 'paused' | 'sold' | 'marked_down';

export interface Piece {
  id: number; code: string; title: string; category: string; size: string;
  bust: number | null; waist: number | null; length: number | null;
  colour: string; fabric: string; description: string; occasions: string[];
  retail_price: number; cost_price: number | null; styling_fee: number; deposit: number;
  received_date: string; enrolled_date: string; status: PieceStatus; photos: string[];
  last_cleaned_at: string | null; sold_price: number | null; closed_at: string | null;
  stats: { uses: number; gross: number; cleaning: number; netRecovered: number; recentOffers: number; recentBookings: number };
  advice: Advice;
}

export interface Discretion { discreet_packaging?: boolean; no_social?: boolean; plain_messages?: boolean; contact_window?: string }

export interface Client {
  id: number; name: string; phone: string; size: string; bust: number | null; waist: number | null; height: number | null;
  preferences: string; notes: string; status: 'invited' | 'active' | 'paused'; has_pin: boolean; discretion: Discretion;
  last_seen_at: string | null; created_at: string; invite_url: string; invite_message: string; invite_token: string;
  request_count?: number; booking_count?: number; last_occasion?: string | null;
}

export interface Request {
  id: number; client_id: number; client_name?: string; occasion: string; event_date: string; days_needed: number;
  budget_max: number; categories: string[]; colours: string[]; size: string; notes: string;
  source: 'client' | 'owner'; status: 'new' | 'curating' | 'sent' | 'accepted' | 'closed'; created_at: string;
  offer_count?: number; declined_count?: number; waiting?: number;
}

export interface Booking {
  id: number; piece_id: number; client_id: number; occasion: string; fitting_mode: 'boutique' | 'home'; fitting_at: string | null;
  handover_date: string; event_date: string; return_due: string; returned_at: string | null; fee: number; deposit: number;
  deposit_status: 'pending' | 'held' | 'released' | 'adjusted'; damage_charge: number; condition_notes: string;
  status: 'confirmed' | 'with_client' | 'returned' | 'completed' | 'cancelled';
  piece_title: string; piece_code: string; piece_photos: string[]; client_name: string; client_phone: string;
  client_discretion: Discretion; last_cleaned_at: string | null; piece_in_cleaning: number | null;
}

/** What a client sees of a piece. */
export interface ClientPiece {
  id: number; code: string; title: string; category: string; size: string; bust: number | null; waist: number | null; length: number | null;
  colour: string; fabric: string; description: string; photos: string[]; styling_fee: number; deposit: number; retail_price: number;
  last_cleaned_at: string | null; cleaning_partner: string;
}

export const CATEGORIES = ['Lehenga', 'Saree', 'Anarkali', 'Festive set', 'Indo-western', 'Gown'];
export const OCCASIONS = ['Wedding', 'Reception', 'Sangeet', 'Mehendi', 'Engagement', 'Cocktail', 'Festival', 'Pooja'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'Free'];
export const COLOURS = ['Ivory', 'Champagne', 'Gold', 'Pastel', 'Blush', 'Red', 'Maroon', 'Emerald', 'Blue', 'Black'];
