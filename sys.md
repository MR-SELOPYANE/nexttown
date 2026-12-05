# NEXT TOWN

## Business Requirements Specification and Wireframe Pack

**Packages:** Traveller / Lift Club | Driver | Cargo Requester | Transporter

|                        |                                          |
| ---------------------- | ---------------------------------------- |
| **Document status**    | Draft for validation                     |
| **Platform statement** | Any mode. One platform.                  |
| **Operating model**    | Run by professionals for professionalism |
| **Version**            | 1.0 \| 12 September 2026                 |

_Prepared from the supplied NEXT TOWN business case and stakeholder change instructions._

---

## Document Control

| Version | Date        | Purpose                                     | Approval Status |
| ------- | ----------- | ------------------------------------------- | --------------- |
| 1.0     | 12 Sep 2026 | Initial consolidated BRS and wireframe pack | Draft           |

### Important Validation Note

> **Legal and regulatory assumption:** The supplied business case states that lift clubs and hiking arrangements do not require an operating licence and that school transport creates specific regulatory and industry risks. These statements are captured as stakeholder assumptions, not as legal advice. NEXT TOWN must obtain written legal and regulatory confirmation before launch, including confirmation from the relevant South African authorities and insurers.

### Business Case Changes Incorporated

- Replace HHSA with NEXT TOWN Platform application.
- Remove all school transport references, journeys, user types, pricing and workflows.
- Replace commuter / daily commuter with Lift Club / find lift club partners.
- Replace "Every mode. One platform." with "Any mode. One platform."
- Add airline seats, charter and air-cargo capacity.
- Add cargo marketplace and cargo movement across van, truck, rail, flight and ship.
- Replace Operators with Transporters.
- Replace "creating jobs" with "creating extra income".
- Apply a transparent 12% NEXT TOWN administration fee model as defined in this document.

## Contents

1. Executive Summary and Scope
2. Stakeholders and User Packages
3. Business Rules and Pricing
4. Functional Requirements
5. Non-Functional and Compliance Requirements
6. Process Flows
7. Low-Fidelity Wireframes
8. Acceptance Criteria, Risks and Traceability

---

## 1. Executive Summary

NEXT TOWN is a multi-modal digital marketplace intended to connect travellers, lift club partners, cargo requesters, drivers and transporters. The platform supports discovery, offers, booking, transparent pricing, online payment, insurance options, trip and load sharing, tracking, cancellation, completion and ratings across road, rail, air and sea movement.

### 1.1 Vision

**Any mode. One platform.**
Run by professionals for professionalism.
Built for travellers and cargo movement for all transporters.

### 1.2 Business Objectives

- Provide one marketplace for lift clubs, rides, airline seats, charter, parcels, freight and cargo capacity.
- Enable cargo requesters to compare transporter offers across vans, trucks, rail, flights and ships.
- Enable drivers and transporters to publish available seats, trips and back-load or empty-leg capacity.
- Provide transparent pricing before confirmation, with no hidden fees.
- Enable secure booking, payment, tracking, insurance options, support, cancellation and completion.
- Create extra income opportunities from available seats and unused cargo capacity.

### 1.3 In Scope

- Traveller and Lift Club marketplace
- Driver and vehicle onboarding
- Cargo requester marketplace
- Transporter capacity and empty-leg marketplace
- Airline seats, charter and cargo space
- Online offers and counter-offers through a masked numeric-only in-app WhatsApp channel
- Online booking, wallet/payment, insurance option, tracking and alerts
- Ratings, verification, support, disputes and administration
- Van, truck, rail, flight and ship modes

### 1.4 Out of Scope

- School transport and school-specific user journeys
- Parent or guardian pricing packages
- Any representation that NEXT TOWN itself is the carrier unless separately authorised
- Voice calls or display of personal phone numbers within the offer-negotiation channel

---

## 2. Stakeholders and User Packages

| Package           | Primary Users                                         | Primary Outcome                                  | Key Functions                                                     |
| ----------------- | ----------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------- |
| Rider / Traveller | Travellers; lift club members                         | Find, compare, book and track movement           | Search, offer, book, pay, share, cancel, rate                     |
| Driver            | Lift providers; drivers                               | Publish seats/trips and earn extra income        | Create trip, accept rider, navigate, track earnings, close trip   |
| Cargo Requester   | Individuals; businesses                               | Move cargo through affordable available capacity | Create load, compare offers, insure, track, receive, verify       |
| Transporter       | Van, truck, rail, airline, charter and ship providers | Monetise available capacity or empty legs        | Create leg, quote, accept load, track earnings, proof of delivery |
| Administrator     | NEXT TOWN operations and support                      | Operate a trusted marketplace                    | Verification, fee rules, disputes, refunds, reporting, audit      |

---

## 3. Business Rules and Pricing

| ID     | Capability             | Requirement                                                                                                                                                          | Primary User       | Priority |
| ------ | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | -------- |
| BR-001 | Branding               | The platform shall display NEXT TOWN and shall not display HHSA.                                                                                                     | All                | Must     |
| BR-002 | Marketplace language   | The platform shall use Lift Club instead of Commuter or Daily Commuter.                                                                                              | All                | Must     |
| BR-003 | Exclusion              | The platform shall not provide school transport features or school-specific packages.                                                                                | All                | Must     |
| BR-004 | Platform proposition   | The proposition shall be "Any mode. One platform."                                                                                                                   | All                | Must     |
| BR-005 | Transparent pricing    | The full price breakdown shall be shown before a booking or load is confirmed.                                                                                       | All                | Must     |
| BR-006 | Administration fee     | The platform shall apply a total 12% NEXT TOWN administration fee in accordance with the approved commercial configuration.                                          | All                | Must     |
| BR-007 | Traveller/driver split | For traveller journeys, the intended fee example is 6% charged to the traveller and 6% deducted from or charged to the driver.                                       | Traveller/Driver   | Must     |
| BR-008 | Transporter offer      | A transporter shall submit a base price and the platform shall automatically calculate and present the applicable NEXT TOWN fee before the requester sees the offer. | Cargo              | Must     |
| BR-009 | Counter-offer privacy  | The in-app WhatsApp negotiation channel shall accept numeric offers only; voice messages and personal numbers shall not be displayed.                                | Cargo              | Must     |
| BR-010 | No hidden fees         | Taxes, insurance, administration fees and any other approved charges shall be itemised before confirmation.                                                          | All                | Must     |
| BR-011 | Professional standard  | Transporters and drivers shall be subject to platform verification appropriate to the service and applicable law.                                                    | Driver/Transporter | Must     |

### 3.1 Pricing Calculation for Validation

The business case contains two fee descriptions that require commercial confirmation: (1) add 12% to a transporter price to create the requester offer, and (2) charge 12% as 6% from the traveller and 6% from the driver. The solution should therefore use configurable fee rules by product type rather than hard-code one formula.

| Scenario    | Base Price | Illustrative Rule                    | Presented Breakdown                                 |
| ----------- | ---------- | ------------------------------------ | --------------------------------------------------- |
| Lift Club   | R100       | Traveller fee R6; driver-side fee R6 | Traveller total and driver net shown separately     |
| Cargo offer | R1,000     | Illustrative 12% platform fee = R120 | Requester sees R1,120 before optional insurance/tax |

---

## 4. Functional Requirements: Rider / Traveller Package

| ID      | Capability   | Requirement                                                                               | Primary User | Priority |
| ------- | ------------ | ----------------------------------------------------------------------------------------- | ------------ | -------- |
| RTR-001 | Registration | Register using verified contact details and accept platform terms.                        | Traveller    | Must     |
| RTR-002 | Profile      | Maintain identity, emergency contact, preferences and payment method.                     | Traveller    | Must     |
| RTR-003 | Search       | Search Lift Club partners by origin, destination, date/time, seat availability and price. | Traveller    | Must     |
| RTR-004 | Compare      | Compare offers using total price, departure, ETA, vehicle and verified status.            | Traveller    | Must     |
| RTR-005 | Offer        | Submit a numeric counter-offer through the masked platform conversation.                  | Traveller    | Should   |
| RTR-006 | Booking      | Reserve an available seat and receive confirmation.                                       | Traveller    | Must     |
| RTR-007 | Payment      | Pay online and receive an itemised receipt.                                               | Traveller    | Must     |
| RTR-008 | Insurance    | Select optional trip insurance where offered and eligible.                                | Traveller    | Should   |
| RTR-009 | Location     | Share pickup point and live trip with selected contacts.                                  | Traveller    | Must     |
| RTR-010 | Tracking     | View driver approach, route progress, ETA and trip status.                                | Traveller    | Must     |
| RTR-011 | Cancellation | Cancel subject to displayed cancellation and refund rules.                                | Traveller    | Must     |
| RTR-012 | Completion   | Confirm arrival and rate/report the completed trip.                                       | Traveller    | Must     |

## 5. Functional Requirements: Driver Package

| ID      | Capability    | Requirement                                                                                   | Primary User | Priority |
| ------- | ------------- | --------------------------------------------------------------------------------------------- | ------------ | -------- |
| DRV-001 | Onboarding    | Register identity, driver information, vehicle and required verification documents.           | Driver       | Must     |
| DRV-002 | Trip creation | Publish origin, destination, route, date/time, available seats, pickup points and base price. | Driver       | Must     |
| DRV-003 | Availability  | Update or withdraw seat availability before departure.                                        | Driver       | Must     |
| DRV-004 | Requests      | Review and accept or decline traveller requests.                                              | Driver       | Must     |
| DRV-005 | Counter-offer | Review numeric counter-offers without exposure of personal phone numbers.                     | Driver       | Should   |
| DRV-006 | Navigation    | Access pickup/drop-off details and journey route.                                             | Driver       | Must     |
| DRV-007 | Trip status   | Mark arriving, boarded, departed, completed or cancelled.                                     | Driver       | Must     |
| DRV-008 | Sharing       | Share trip status and estimated arrival time.                                                 | Driver       | Must     |
| DRV-009 | Earnings      | View gross fare, platform fee, net earnings, payment status and history.                      | Driver       | Must     |
| DRV-010 | Safety        | Access support, incident reporting and emergency functionality.                               | Driver       | Must     |
| DRV-011 | Completion    | Close the trip after arrival and trigger settlement workflow.                                 | Driver       | Must     |
| DRV-012 | Rating        | Rate travellers and submit factual incident reports.                                          | Driver       | Should   |

## 6. Functional Requirements: Cargo Requester Package

| ID      | Capability         | Requirement                                                                                          | Primary User | Priority |
| ------- | ------------------ | ---------------------------------------------------------------------------------------------------- | ------------ | -------- |
| CAR-001 | Load request       | Create cargo request with collection, delivery, cargo type, dimensions, weight, handling and timing. | Requester    | Must     |
| CAR-002 | Multi-modal search | Search truck, rail, flight and ship capacity, including empty legs and back-load space.              | Requester    | Must     |
| CAR-003 | Air options        | Search airline seats where permitted, charter options and air-cargo space.                           | Requester    | Must     |
| CAR-004 | Matching           | Match cargo requirements to suitable available transport capacity.                                   | Requester    | Must     |
| CAR-005 | Offers             | Receive and compare transporter offers with itemised fees.                                           | Requester    | Must     |
| CAR-006 | Counter-offer      | Send numeric-only counter-offers through the masked channel.                                         | Requester    | Should   |
| CAR-007 | Booking            | Book the selected load movement online.                                                              | Requester    | Must     |
| CAR-008 | Payment            | Pay online and receive an itemised receipt.                                                          | Requester    | Must     |
| CAR-009 | Depot              | Share and confirm loading depot and authorised contact details.                                      | Requester    | Must     |
| CAR-010 | Insurance          | Select available cargo insurance and receive policy evidence.                                        | Requester    | Should   |
| CAR-011 | Tracking           | Track collection, transit, exceptions, ETA and delivery.                                             | Requester    | Must     |
| CAR-012 | Cancellation       | Cancel subject to displayed terms and operational status.                                            | Requester    | Must     |
| CAR-013 | Receipt            | Confirm cargo receipt and capture proof of condition.                                                | Requester    | Must     |
| CAR-014 | Rating             | Rate the service and verify cargo delivery.                                                          | Requester    | Must     |

## 7. Functional Requirements: Transporter Package

| ID      | Capability     | Requirement                                                                                      | Primary User | Priority |
| ------- | -------------- | ------------------------------------------------------------------------------------------------ | ------------ | -------- |
| TRN-001 | Onboarding     | Register transporter details, mode, vehicles/assets, insurance and required compliance evidence. | Transporter  | Must     |
| TRN-002 | Create leg     | Publish route leg, mode, capacity, availability window, loading constraints and back-load space. | Transporter  | Must     |
| TRN-003 | Pricing        | Submit a base charge; view the applicable NEXT TOWN fee before publishing.                       | Transporter  | Must     |
| TRN-004 | Insurance      | Declare or select cargo insurance arrangements applicable to the load.                           | Transporter  | Must     |
| TRN-005 | Accept load    | Review cargo details and accept, decline or counter-offer.                                       | Transporter  | Must     |
| TRN-006 | Loading window | Specify time available to load and confirm collection.                                           | Transporter  | Must     |
| TRN-007 | Status         | Update accepted, arriving, loading, in transit, delayed, delivered or cancelled.                 | Transporter  | Must     |
| TRN-008 | Tracking       | Share location/status and estimated arrival, subject to the selected transport mode.             | Transporter  | Must     |
| TRN-009 | Earnings       | Track gross price, fees, net earnings and settlement.                                            | Transporter  | Must     |
| TRN-010 | Cancellation   | Cancel a leg subject to rules, notification and dispute handling.                                | Transporter  | Must     |
| TRN-011 | Delivery       | Capture proof of delivery and close the trip after delivery.                                     | Transporter  | Must     |
| TRN-012 | Modes          | Support van, truck, rail, flight and ship provider workflows.                                    | Transporter  | Must     |

## 8. Shared Platform and Administration Requirements

| ID      | Capability            | Requirement                                                                                     | Primary User | Priority |
| ------- | --------------------- | ----------------------------------------------------------------------------------------------- | ------------ | -------- |
| PLT-001 | Marketplace           | Provide product categories for Lift Club, rides, parcels, freight, flights, charter and cargo.  | All          | Must     |
| PLT-002 | Identity verification | Apply role-based verification and maintain status and audit history.                            | Admin        | Must     |
| PLT-003 | Notifications         | Send booking, offer, payment, loading, delay, cancellation, delivery and settlement alerts.     | All          | Must     |
| PLT-004 | Payments              | Support authorised online payment, refunds, settlement and reconciliation.                      | All          | Must     |
| PLT-005 | Masked messaging      | Protect contact details and enforce numeric-only offer input where configured.                  | All          | Must     |
| PLT-006 | Support               | Provide help, incident, complaint and dispute case management.                                  | All          | Must     |
| PLT-007 | Ratings               | Provide post-completion ratings with moderation and dispute controls.                           | All          | Should   |
| PLT-008 | Audit                 | Record material actions, consents, pricing changes, status changes and administrative access.   | Admin        | Must     |
| PLT-009 | Configuration         | Configure products, fees, limits, cancellation rules, insurance and verification rules.         | Admin        | Must     |
| PLT-010 | Reporting             | Report bookings, loads, completion, cancellation, fees, settlements, incidents and utilisation. | Admin        | Must     |

## 9. Non-Functional, Security and Compliance Requirements

| ID      | Capability    | Requirement                                                                                          | Primary User | Priority |
| ------- | ------------- | ---------------------------------------------------------------------------------------------------- | ------------ | -------- |
| NFR-001 | Privacy       | Process personal information under approved privacy notices, consent and retention rules.            | All          | Must     |
| NFR-002 | Security      | Encrypt data in transit and at rest and use least-privilege access.                                  | All          | Must     |
| NFR-003 | Payments      | Use an approved payment provider; the platform shall not expose full card credentials.               | All          | Must     |
| NFR-004 | Availability  | Define and monitor service availability targets before production approval.                          | All          | Must     |
| NFR-005 | Performance   | Define measurable response-time targets for search, offers, booking and tracking.                    | All          | Must     |
| NFR-006 | Scalability   | Scale by user, region, mode, transaction and tracking event volume.                                  | All          | Must     |
| NFR-007 | Accessibility | Design mobile and web experiences for accessible navigation, contrast and readable content.          | All          | Must     |
| NFR-008 | Auditability  | Retain tamper-evident transaction and administrative audit records.                                  | Admin        | Must     |
| NFR-009 | Resilience    | Provide backup, recovery, monitoring and incident response arrangements.                             | Admin        | Must     |
| NFR-010 | Location data | Collect and share location only for disclosed purposes and authorised periods.                       | All          | Must     |
| NFR-011 | Legal gate    | Do not activate a product or mode until legal, licensing, insurance and consumer terms are approved. | Admin        | Must     |

### 9.1 Required Legal and Policy Decisions

- Confirm legal definition and operating model for Lift Club services.
- Confirm licensing and permit obligations by road, rail, aviation and maritime product.
- Confirm whether seat-based air cargo is permitted for each airline/charter scenario and under what conditions.
- Approve cargo exclusions, dangerous goods controls and prohibited-item rules.
- Approve insurance responsibilities, limits, exclusions and claims processes.
- Approve consumer terms, cancellation, refund, dispute and marketplace liability wording.
- Approve POPIA roles, privacy notices, consent, retention and cross-border data handling.
- Confirm whether 12% pricing is inclusive or exclusive of VAT and how the fee is split by product.

---

## 10. End-to-End Process Flows

### 10.1 Rider / Traveller

Register → Verify profile → Search Lift Club → Compare total prices → Select or submit numeric offer → Driver accepts → Pay → Receive confirmation → Share pickup → Track trip → Confirm arrival → Rate / Report

### 10.2 Driver

Register → Verify driver and vehicle → Create trip and seat capacity → Publish price → Review requests/offers → Accept → Travel to pickup → Start trip → Share ETA/status → Complete trip → View settlement → Rate / Report

### 10.3 Cargo Requester

Register → Create cargo request → Search/match available legs → Receive offers → Compare detailed prices → Counter-offer if needed → Select transporter → Add insurance → Pay → Share depot → Track load → Receive cargo → Verify condition → Rate

### 10.4 Transporter

Register → Verify business/mode/assets → Create available leg/back-load → Set base price and loading window → Receive match/request → Accept or counter-offer → Collect/load → Update status and ETA → Deliver → Capture proof of delivery → Close trip → Track earnings

---

## Low-Fidelity Wireframes

_Wireframe intent: Low-fidelity layout for validation by business, legal, UX, security and technology stakeholders._

### WF-R1: Traveller Home

_Lift Club and travel marketplace_

```
NEXT TOWN
Where do you want to go?
From [ Current location ]
To [ Destination ]
Date & time [ Select ]
Seats [ 1 ]
[ SEARCH LIFT CLUBS ]

Marketplace
Lift Club | Flights | Charter | Parcels | Cargo

Quick actions
My trips | Track | Wallet | Support

Home  Search  Trips  Wallet  Alerts  Profile
```

### WF-R2: Lift Club Results

_Compare partners and transparent prices_

```
NEXT TOWN
Filters
Departure time | Price | Seats | Verified

Offer 1
Verified driver • 07:00
Pretoria → Johannesburg
Base fare R100 | NEXT TOWN fee R6
TOTAL PAYABLE R106
[ VIEW & BOOK ]

Offer 2
Verified driver • 07:30
Pretoria → Johannesburg
TOTAL PAYABLE R112
[ MAKE OFFER ]

Home  Search  Trips  Wallet  Alerts  Profile
```

### WF-R3: Booking and Price Breakdown

_No hidden fees, ever_

```
NEXT TOWN
Trip
Route • Date • Driver • Vehicle • Seat

Price breakdown
Base fare ................ R100
Traveller admin fee (6%) .. R6
Insurance (optional) ..... R10
TOTAL .................... R116

Terms
[ ] I accept cancellation and marketplace terms
[ CONFIRM & PAY ]

Home  Search  Trips  Wallet  Alerts  Profile
```

### WF-R4: Live Trip

_Traveller tracking screen_

```
NEXT TOWN
Trip status
Driver approaching • ETA 8 min
[ MAP / LIVE ROUTE ]

Safety & sharing
Share live trip | Emergency | Support

Journey
Pickup → In progress → Arrival
[ CONFIRM ARRIVAL ]

Home  Search  Trips  Wallet  Alerts  Profile
```

### WF-D1: Driver Dashboard

_Trips, requests and earnings_

```
NEXT TOWN
Today
2 active trips | 5 seats available

Actions
Create trip | Review requests | Go online
[ CREATE TRIP ]

Earnings
Gross R1,200 | Fees R72 | Net R1,128
[ VIEW EARNINGS ]

Home  Requests  Trips  Earnings  Profile
```

### WF-D2: Create Lift Club Trip

_Publish available seats_

```
NEXT TOWN
Route
From [ ]  To [ ]
Date/time [ ]
Pickup points [ Add ]

Capacity and price
Available seats [ ]
Driver base price [ R ]
Fee and net preview [ calculated ]

Controls
Cancellation rule [ Select ]
[ ] Confirm trip information
[ PUBLISH TRIP ]

Home  Requests  Trips  Earnings  Profile
```

### WF-C1: Cargo Request

_Multi-modal cargo movement_

```
NEXT TOWN
Cargo details
Type [ ]  Weight [ ]  Dimensions [ ]
Collection [ ]  Delivery [ ]
Load date/window [ ]
Handling / restrictions [ ]

Modes
[ ] Van  [ ] Truck  [ ] Rail  [ ] Flight  [ ] Ship

Protection
Insurance required? [ Yes/No ]
Photos / documents [ Upload ]
[ FIND CAPACITY ]

Home  Requests  Offers  Loads  Wallet
```

### WF-C2: Cargo Offers

_Compare affordable offers_

```
NEXT TOWN
Matched offers
Truck • Empty leg • Verified
Base R1,000 + NEXT TOWN R120
Insurance R80 | TOTAL R1,200
[ SELECT OFFER ]

Alternative
Rail • Available capacity
TOTAL R1,050 | ETA shown
[ VIEW DETAILS ]

Counter-offer
Numeric amount only [ R________ ]
No voice or personal numbers displayed
[ SEND OFFER ]

Home  Requests  Offers  Loads  Wallet
```

### WF-C3: Cargo Tracking and Receipt

_Collection to proof of delivery_

```
NEXT TOWN
Live status
Arriving at depot → Loaded → In transit
[ MAP / STATUS TIMELINE ]
ETA [ ] | Exception [ none ]

Actions
Share load | Support | Insurance claim

Delivery
Proof of delivery [ View ]
Condition [ Accept / Report issue ]
[ RECEIVE & VERIFY ]

Home  Requests  Offers  Loads  Wallet
```

### WF-T1: Transporter Dashboard

_Capacity, loads and earnings_

```
NEXT TOWN
Operations
Active legs 3 | Offers 5 | Deliveries 2

Actions
Create leg | Match loads | Update status
[ CREATE AVAILABLE LEG ]

Earnings
Gross | NEXT TOWN fee | Net | Settlement
[ VIEW EARNINGS ]

Home  Legs  Loads  Earnings  Profile
```

### WF-T2: Create Available Leg

_Van / Truck / Rail / Flight / Ship_

```
NEXT TOWN
Leg details
Mode [ Select ]
Origin [ ]  Destination [ ]
Departure and arrival window [ ]

Capacity
Space / weight / dimensions [ ]
Back-load or empty leg [ Yes/No ]
Time available to load [ ]

Commercial
Base charge [ R ]
NEXT TOWN fee [ calculated ]
Cargo insurance [ Add/Declare ]
[ PUBLISH LEG ]

Home  Legs  Loads  Earnings  Profile
```

### WF-T3: Manage Load and Delivery

_Accept, track and close_

```
NEXT TOWN
Load request
Cargo summary | Depot | Load window
Requester offer and fee breakdown
[ ACCEPT LOAD ]

Trip controls
Arriving | Loading | In transit | Delayed
Share ETA | Cancel leg | Support

Delivery
Capture proof of delivery
Recipient confirmation [ pending ]
[ CLOSE AFTER DELIVERY ]

Home  Legs  Loads  Earnings  Profile
```

---

## 11. Acceptance Criteria

| ID     | Capability       | Requirement                                                                                         | Primary User | Priority |
| ------ | ---------------- | --------------------------------------------------------------------------------------------------- | ------------ | -------- |
| AC-001 | Brand            | No HHSA or school transport text, menus, workflows or packages remain.                              | All          | Pass     |
| AC-002 | Lift Club        | A traveller can search, compare, book, pay, track, cancel and rate a Lift Club trip.                | Traveller    | Pass     |
| AC-003 | Driver           | A verified driver can publish seats, accept requests, complete a trip and see net earnings.         | Driver       | Pass     |
| AC-004 | Cargo            | A requester can create a load and compare suitable transport offers across enabled modes.           | Requester    | Pass     |
| AC-005 | Transporter      | A transporter can publish an available leg, accept a load, update status and close delivery.        | Transporter  | Pass     |
| AC-006 | Pricing          | The user sees an itemised total before confirmation, including the approved NEXT TOWN fee.          | All          | Pass     |
| AC-007 | Offer channel    | The configured offer channel permits numeric offer input and does not display personal numbers.     | All          | Pass     |
| AC-008 | School exclusion | School transport cannot be selected, marketed or configured by standard users.                      | All          | Pass     |
| AC-009 | Audit            | Bookings, offers, payments, status changes, cancellations and delivery confirmations are auditable. | Admin        | Pass     |
| AC-010 | Legal gate       | Each product is enabled only after recorded legal, compliance, insurance and commercial approval.   | Admin        | Pass     |

## 12. Key Risks and Controls

| Risk                                           | Impact                                         | Required Control                                                                |
| ---------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------- |
| Incorrect classification of Lift Club activity | Regulatory, insurance and platform exposure    | Written legal opinion and product-specific launch approval                      |
| Fee model ambiguity                            | Incorrect prices, settlements or tax treatment | Commercial decision, configurable fee engine and tested examples                |
| Transporter or driver fraud                    | Safety, loss and trust failures                | Risk-based onboarding, verification, monitoring and suspension                  |
| Cargo loss or damage                           | Claims and financial/reputational loss         | Clear custody events, insurance evidence, proof of delivery and claims workflow |
| Location/privacy misuse                        | Privacy and safety harm                        | Purpose limitation, consent, access control and retention rules                 |
| Off-platform contact or payment                | Fraud and fee leakage                          | Masked contact, platform messaging, warnings and monitoring                     |
| Mode-specific constraints                      | Invalid booking or unsafe transport            | Per-mode eligibility, prohibited goods and compliance rules                     |

## 13. Open Decisions

- Approve the final 12% fee calculation by product and confirm VAT treatment.
- Confirm whether "Rider" remains user-facing terminology or is replaced by "Traveller" throughout.
- Confirm which transport modes launch first and which remain future phases.
- Confirm payment methods, settlement timing and refund ownership.
- Confirm verification evidence required for each category of driver and transporter.
- Confirm insurance products, underwriter integrations and claims responsibilities.
- Confirm exact rules for numeric-only WhatsApp integration and fallback in-app messaging.
- Confirm cargo categories, limits, prohibited items and dangerous goods policy.

## 14. Traceability Summary

The requirements align the supplied business case changes to four operational packages: Rider/Traveller, Driver, Cargo Requester and Transporter. Shared services cover identity, pricing, payments, messaging, insurance, tracking, support, ratings, audit and administration. Detailed solution design, interface specifications, data models, legal approvals and test cases should be derived from the approved requirements IDs in this document.
