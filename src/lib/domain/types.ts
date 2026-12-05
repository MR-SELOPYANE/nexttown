import type { FareBreakdown, FareQuote } from "../pricing/types";

export type Role =
  | "traveler"
  | "driver"
  | "trucker"
  | "airline"
  | "business"
  | "transporter"
  | "school"
  | "admin";

export type MarketType =
  | "ride"
  | "parcel"
  | "freight"
  | "flight"
  | "van"
  | "truck"
  | "rail"
  | "ship"
  | "school";

export type VerificationStatus = "unverified" | "pending" | "verified" | "rejected";

export type DocKind = "id" | "address" | "selfie" | "licence" | "vehicle";

export type KycDoc = {
  id: string;
  name: string;
  kind: DocKind;
  uploaded: boolean;
};

export type Kyc = {
  identityStatus: VerificationStatus;
  faceStatus: VerificationStatus;
  phoneStatus: VerificationStatus;
  driverStatus: VerificationStatus;
  vehicleStatus: VerificationStatus;
  idType: "sa-id" | "passport";
  idNumber: string;
  licenceNumber: string;
  documents: KycDoc[];
};

export type Preferences = {
  push: boolean;
  sms: boolean;
  email: boolean;
  marketing: boolean;
};

export type User = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: Role;
  status: "active" | "suspended";
  passwordHash: string;
  twoFactorEnabled: boolean;
  kyc: Kyc;
  emergencyContact: string;
  emergencyNumber: string;
  preferences: Preferences;
  createdAt: number;
};

export type SessionUser = Pick<
  User,
  | "id"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "role"
  | "status"
  | "twoFactorEnabled"
  | "kyc"
  | "emergencyContact"
  | "emergencyNumber"
  | "preferences"
  | "createdAt"
>;

export type BookingStatus = "requested" | "confirmed" | "in_transit" | "completed" | "cancelled";

export type PaymentState = "none" | "processing" | "held" | "paid" | "refunded";

/** BRS §22 — four-category review with an optional written comment. */
export type BookingReview = {
  safety: number;
  punctuality: number;
  cleanliness: number;
  communication: number;
  comment?: string;
};

export type Booking = {
  id: string;
  ref: string;
  userId: string;
  listingId: string;
  type: MarketType;
  title: string;
  route: string;
  from: string;
  to: string;
  price: number;
  /** Signed, expiring quote the price was charged against (dynamic pricing). */
  fareQuote?: FareQuote;
  /** Human-readable breakdown captured at booking time. */
  fareBreakdown?: FareBreakdown;
  quantity: number;
  status: BookingStatus;
  payment: PaymentState;
  paymentCheckoutUrl?: string;
  paymentProvider?: "payfast" | "ozow";
  paidFromWallet: boolean;
  createdAt: number;
  pickupLocation?: { lat: number; lng: number };
  dropoffLocation?: { lat: number; lng: number };
  completedAt?: number;
  note?: string;
  rating?: number;
  review?: BookingReview;
  /** OTP code for parcel proof-of-delivery (BRS §14). */
  podCode?: string;
  /** Free-text parcel description/photos for couriers to verify (BRS §14). */
  parcelDetails?: string;
};

export type ListingStatus = "live" | "paused" | "archived";

export type Listing = {
  id: string;
  ownerId: string;
  type: MarketType;
  title: string;
  from: string;
  to: string;
  when: string;
  price: number;
  capacity: string;
  seats: number;
  meta: string[];
  rating: number;
  tags: string[];
  status: ListingStatus;
  createdAt: number;
};

export type TxnKind = "topup" | "payment" | "escrow_hold" | "escrow_release" | "refund" | "payout";

export type TxnStatus = "pending" | "completed" | "failed";

export type PaymentMethod = "wallet" | "card" | "payfast" | "ozow";

export type Txn = {
  id: string;
  userId: string;
  kind: TxnKind;
  label: string;
  amount: number;
  method: PaymentMethod;
  status: TxnStatus;
  ref?: string;
  createdAt: number;
  provider?: "payfast" | "ozow" | "wallet";
  providerTransactionId?: string;
  receiptId?: string;
};

export type NotificationKind = "trip" | "payment" | "safety" | "system";

export type AppNotification = {
  id: string;
  userId: string;
  title: string;
  body: string;
  kind: NotificationKind;
  read: boolean;
  createdAt: number;
};

export type SosLog = {
  id: string;
  userId: string;
  at: number;
  where: string;
};

export type SupportTicket = {
  id: string;
  userId?: string;
  topic: string;
  subject: string;
  message: string;
  status: "open" | "resolved";
  createdAt: number;
};

export type Review = {
  id: string;
  bookingId: string;
  userId: string;
  targetLabel: string;
  safety: number;
  punctuality: number;
  cleanliness: number;
  communication: number;
  comment: string;
  createdAt: number;
};

export type Wallet = {
  userId: string;
  balance: number;
  currency: "ZAR";
};

export type PayoutAccount = {
  id: string;
  userId: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  branchCode: string;
  verified: boolean;
};

/** BRS §12 — saved favourite destination for one-tap quick search. */
export type FavouriteDestination = {
  id: string;
  userId: string;
  label: string;
  from: string;
  to: string;
  createdAt: number;
};

export type LiftClubDays = "weekdays" | "all-week" | "weekends" | "mon-wed-fri" | "tue-thu";

/** BRS §17 — a recurring lift club plan with cost sharing and a subscription. */
export type LiftClubPlan = {
  id: string;
  userId: string;
  from: string;
  to: string;
  time: string;
  days: LiftClubDays;
  weeklyCost: number;
  partners: number;
  subscribed: boolean;
  createdAt: number;
};

/** RTR-003 — Lift Club partner listing for the marketplace. */
export type LiftClubListing = {
  id: string;
  driverId: string;
  origin: string;
  destination: string;
  date: string; // ISO date string (YYYY-MM-DD)
  time: string; // HH:MM format
  seatsAvailable: number;
  basePrice: number; // base fare per seat in ZAR
  vehicle: string; // vehicle type/description
  verified: boolean; // driver verified status
  driverRating: number; // 0-5
  driverIdNumber?: string; // masked for privacy
  createdAt: number;
};

/** RTR-005/006 — Counter-offer in the masked platform conversation. */
export type LiftClubOffer = {
  id: string;
  userId: string;
  listingId: string;
  driverId: string;
  seats: number;
  offeredPrice: number; // total price offered by traveller
  basePrice: number; // driver's listed base price
  status: "pending" | "accepted" | "rejected" | "expired";
  createdAt: number;
  respondedAt?: number;
};

/** RTR-007 — Itemised fare breakdown for Lift Club (base + 6% traveller fee + 6% driver fee + optional insurance). */
export type LiftClubFareBreakdown = {
  baseFare: number;
  travellerFee: number; // 6% per BR-007
  driverFee: number; // 6% per BR-007
  insurance: number; // optional
  total: number;
};

/** RTR-006/011/012 — Lift Club booking with itemised pricing and lifecycle. */
export type LiftClubBooking = {
  id: string;
  userId: string;
  listingId: string;
  driverId: string;
  origin: string;
  destination: string;
  date: string;
  time: string;
  seats: number;
  basePrice: number;
  totalPrice: number;
  fareBreakdown: LiftClubFareBreakdown;
  status: "requested" | "confirmed" | "in_transit" | "completed" | "cancelled";
  payment: "none" | "processing" | "held" | "paid" | "refunded";
  createdAt: number;
  completedAt?: number;
  cancelledAt?: number;
  cancellationReason?: string;
  rating?: number;
  review?: {
    safety: number;
    punctuality: number;
    cleanliness: number;
    communication: number;
    comment?: string;
  };
};

export type MaskedThread = {
  id: string;
  bookingId: string;
  participants: Record<string, string>; // userId -> display label
  createdAt: number;
};

export type MaskedMessage = {
  id: string;
  threadId: string;
  senderId: string;
  senderLabel: string;
  body: string;
  isSystem: boolean;
  createdAt: number;
};

/** BRS §6 / CAR-001 — a cargo requester's load specification. */
export type CargoType =
  | "general"
  | "perishable"
  | "hazardous"
  | "fragile"
  | "overweight"
  | "container"
  | "livestock"
  | "documents";

export type CargoHandling =
  | "none"
  | "pallet_jack"
  | "forklift"
  | "crane"
  | "tailgate"
  | "climate_controlled";

export type CargoMode = "van" | "truck" | "rail" | "flight" | "ship";

export type CargoRequestStatus =
  | "draft"
  | "open"
  | "offered"
  | "booked"
  | "in_transit"
  | "completed"
  | "cancelled";

export type CargoRequest = {
  id: string;
  ref: string;
  requesterId: string;
  collectionAddress: string;
  collectionContact: string;
  deliveryAddress: string;
  deliveryContact: string;
  cargoType: CargoType;
  cargoDescription: string;
  weightKg: number;
  lengthM: number;
  widthM: number;
  heightM: number;
  volumeM3: number;
  handling: CargoHandling;
  restrictions: string[];
  loadDate: string;
  loadWindow: string;
  timingNotes: string;
  modePreferences: CargoMode[];
  insuranceRequired: boolean;
  insuranceValue: number;
  photoUrls: string[];
  status: CargoRequestStatus;
  createdAt: number;
  updatedAt: number;
};

export type CargoLegKind = "empty_leg" | "back_load" | "scheduled";

export type CargoOfferStatus =
  | "pending"
  | "countered"
  | "accepted"
  | "rejected"
  | "expired"
  | "withdrawn";

export type CargoOffer = {
  id: string;
  requestId: string;
  transporterId: string;
  transporterLabel: string;
  mode: CargoMode;
  legKind: CargoLegKind;
  basePrice: number;
  platformFee: number;
  insurancePrice: number;
  insuranceProvider?: string;
  insurancePolicy?: string;
  total: number;
  etaHours: number;
  capacityKg: number;
  capacityM3: number;
  notes: string;
  status: CargoOfferStatus;
  counterAmount?: number;
  createdAt: number;
  respondedAt?: number;
};

export type CargoInsuranceOption = {
  id: string;
  provider: string;
  policyType: string;
  coverageValue: number;
  premium: number;
  terms: string[];
  placeholder: boolean;
};

export type CargoBookingStatus =
  | "requested"
  | "confirmed"
  | "at_depot"
  | "loaded"
  | "in_transit"
  | "arrived"
  | "delivered"
  | "completed"
  | "cancelled";

export type CargoBooking = {
  id: string;
  ref: string;
  requestId: string;
  requesterId: string;
  transporterId: string;
  transporterLabel: string;
  mode: CargoMode;
  offerId: string;
  basePrice: number;
  platformFee: number;
  insurancePrice: number;
  insuranceProvider?: string;
  insurancePolicy?: string;
  total: number;
  collectionAddress: string;
  collectionContact: string;
  deliveryAddress: string;
  deliveryContact: string;
  collectionDepot?: string;
  deliveryDepot?: string;
  weightKg: number;
  status: CargoBookingStatus;
  payment: PaymentState;
  paidFromWallet: boolean;
  podCode?: string;
  podPhotoUrl?: string;
  podCondition?: "good" | "damaged" | "partial";
  podNotes?: string;
  rating?: number;
  review?: {
    punctuality: number;
    care: number;
    communication: number;
    value: number;
    comment?: string;
  };
  createdAt: number;
  updatedAt: number;
  completedAt?: number;
};

export type CargoTrackingStage =
  | "requested"
  | "confirmed"
  | "at_depot"
  | "loaded"
  | "in_transit"
  | "arrived"
  | "delivered"
  | "completed";

export type CargoTrackingEvent = {
  id: string;
  bookingId: string;
  stage: CargoTrackingStage;
  label: string;
  at: number;
  note?: string;
};

export type CargoException = {
  id: string;
  bookingId: string;
  kind: "delay" | "damage" | "missing" | "route" | "customs" | "other";
  message: string;
  status: "open" | "acknowledged" | "resolved";
  createdAt: number;
  resolvedAt?: number;
};

export type TransportMode = CargoMode;

export type TransporterVehicle = {
  id: string;
  assetType: string;
  registration: string;
  capacityKg: number;
  capacityM3: number;
  dimensions: { lengthM: number; widthM: number; heightM: number };
  verified: boolean;
};

export type TransporterComplianceDocument = {
  id: string;
  name: string;
  kind: "identity" | "licence" | "vehicle" | "insurance" | "operating";
  status: VerificationStatus;
  expiresAt?: string;
};

export type TransporterProfile = {
  id: string;
  userId: string;
  legalName: string;
  tradingName: string;
  contactName: string;
  phone: string;
  email: string;
  modes: TransportMode[];
  vehicles: TransporterVehicle[];
  insuranceProvider: string;
  insurancePolicy: string;
  insuranceCoverage: number;
  complianceDocuments: TransporterComplianceDocument[];
  status: "draft" | "pending_review" | "approved" | "suspended";
  createdAt: number;
  updatedAt: number;
};

export type LegStatus = "draft" | "published" | "paused" | "completed" | "cancelled";

export type AvailableLeg = {
  id: string;
  transporterId: string;
  mode: TransportMode;
  origin: string;
  destination: string;
  departureWindow: string;
  arrivalWindow: string;
  availableFrom: string;
  availableTo: string;
  capacityKg: number;
  capacityM3: number;
  dimensions: { lengthM: number; widthM: number; heightM: number };
  loadingConstraints: string[];
  backLoad: boolean;
  loadTimeMinutes: number;
  baseCharge: number;
  platformFee: number;
  insuranceMode: "platform" | "declared" | "none";
  insuranceProvider?: string;
  insurancePolicy?: string;
  insurancePremium: number;
  status: LegStatus;
  createdAt: number;
  updatedAt: number;
};

export type LoadStatus =
  | "offered"
  | "countered"
  | "accepted"
  | "declined"
  | "arriving"
  | "loading"
  | "in_transit"
  | "delayed"
  | "delivered"
  | "cancelled"
  | "closed";

export type TransporterLoad = {
  id: string;
  legId: string;
  cargoBookingId?: string;
  requestId?: string;
  transporterId: string;
  requesterId: string;
  cargoDescription: string;
  origin: string;
  destination: string;
  weightKg: number;
  loadingWindow: string;
  baseCharge: number;
  platformFee: number;
  gross: number;
  net: number;
  status: LoadStatus;
  counterAmount?: number;
  delayNote?: string;
  podPhotoUrl?: string;
  podCondition?: "good" | "damaged" | "partial";
  podNotes?: string;
  settledAt?: number;
  createdAt: number;
  updatedAt: number;
};
