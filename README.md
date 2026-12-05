# BatCar

A mobile marketplace for buying and selling cars.

**Android APK:** Pending build. Replace this line with the real public APK download link before submission.

## Installation

Install Node.js and create a Supabase project. Run `schema.sql` once in its SQL editor. Copy `.env.example` to `.env` and enter your project URL and publishable key (never a service role key). Enable email/password authentication. If email confirmation is enabled, users must confirm before logging in.

```bash
npm install
npx expo install --fix
npx expo start
```

Open with a compatible Expo Go version or an Android development build. To build an APK, run `npx eas-cli login`, `npx eas-cli build:configure`, then `npx eas-cli build --platform android --profile preview`. Configure both EXPO_PUBLIC variables in the EAS build environment if the local .env is excluded. Download and install the APK, test it, and add its public download link above.

## Functional Guide

### 1. Project Overview
Application name: BatCar. Category: Automotive marketplace. Users can browse vehicles, publish their own cars with photographs, and save listings they like. Sellers can maintain their listings and buyers can contact sellers by phone.

### 2. User Access & Permissions
Guests can access login and registration only. Members can access Home, Catalog, Add Car, Profile, My Listings, Favourites and Details. Only listing owners can edit or delete their cars. Database row-level security enforces ownership.

### 3. Authentication & Session Handling
Supabase restores the session on startup and emits an authentication event. A valid session opens the main tabs; otherwise the auth stack is displayed. Registration creates an account and may require email confirmation. Login opens the main app. Logout clears the session and removes protected navigation. Session data is persisted through Expo SecureStore, with token refresh while the app is active.

### 4. Navigation Structure
The root conditionally renders the auth stack or the four main tabs. Home, Catalog and Profile contain nested native stacks. Details and Edit receive a car ID. Profile also opens My Listings and Favourites.

### 5. List → Details Flow
The catalog fetches cars from Supabase and supports text search, fuel filtering and pull-to-refresh. Tapping a card passes its ID to Details, which fetches the individual listing.

### 6. Data Source & Backend
Real Supabase backend: PostgreSQL, Auth and Storage. Cars and favourites are fetched over the network. Photos are uploaded to the car-photos bucket.

### 7. Data Operations (CRUD)
Read: fetch lists and individual cars. Create: submit Add Car. Update: owner opens Edit and saves changes. Delete: owner confirms removal. Lists and details reload on navigation focus. Favourites can be added and removed.

### 8. Forms & Validation
Forms use controlled inputs, a fuel/transmission picker and a negotiable-price switch. KeyboardAvoidingView, scrollable content, safe area and status bar are used.

### 9. List all forms in the application
Login, Register, Add Car, Edit Car and catalog search/filter. Email must have a valid format; password is required and at least six characters; confirmation must match. Brand and model are required; year must be four digits within range; price must be positive; mileage must be a nonnegative integer; description must have at least ten characters; phone must match the supported phone format.

### 10. Native Device Features
Expo ImagePicker requests camera or gallery permission and lets sellers take or select a vehicle photo. The selected image is previewed and uploaded to Supabase Storage when saving. The resulting URL is stored in the listing and displayed in the catalog and details.

### 11. Typical User Flow
1. Register and log in.
2. Browse or filter vehicles and open details.
3. Save a favourite or publish a car with a photo.
4. Open My Listings, edit or delete a listing, then log out.

### 12. Error & Edge Case Handling
Authentication and validation errors are displayed in forms. Lists and details show loading, error and empty states. Users can retry failed reads. Permission denial and photo errors display alerts. Deletion requires confirmation. Database policies restrict mutations to owners.

## Manual verification before submission
- Register two accounts; confirm email if enabled; log in and restart the app.
- Create a listing with camera and gallery photos; verify it appears after refresh.
- Edit and delete as owner; verify another account cannot edit/delete it.
- Search, filter, save and remove favourites; verify persistence.
- Try invalid inputs, denied camera permissions and disconnected network.
- Verify keyboard does not cover inputs on Android and install the built APK on a real device.
- Confirm public repository, at least five genuine meaningful commits across three different days, working APK link and README.

Known limitations: listing photos are publicly readable by URL; phone numbers are visible to signed-in members. Replaced/deleted listing photos are not automatically removed from storage. This source has not been run against a live Supabase project or tested on Android yet.
