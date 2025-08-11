# OmniaCare Scheduler

A comprehensive Next.js application for managing home health nurse scheduling in Las Vegas and Southern Nevada. This application helps schedule planners efficiently manage nurses, visits, and optimize routes while considering distance, traffic, and point-based workload constraints.

## Features

### 🏥 Nurse Management
- **Nurse Profiles**: Track nurses with home addresses, contact information, and employment status
- **Availability Tracking**: Monitor nurse availability on specific days
- **Employment Types**: Distinguish between full-time and part-time nurses
- **Active/Inactive Status**: Manage nurse availability status

### 📅 Visit Scheduling
- **Patient Visits**: Create and manage patient visits with addresses and timing
- **Visit Types**: Distinguish between new admits (4 points) and revisits (1 point)
- **Assignment System**: Assign nurses to specific visits
- **Status Tracking**: Monitor visit status (scheduled, in-progress, completed, cancelled)
- **Smart Time Scheduling**: Optional recommended times with automatic optimal time calculation

### 🎯 Smart Recommendations
- **AI-Powered Assignments**: Get intelligent nurse recommendations based on:
  - Distance from nurse's home to visit location
  - Current daily and weekly point totals
  - Full-time vs part-time constraints
  - Nurse availability on visit date
- **Point System**: 
  - Full-time nurses: Minimum 50 points/week, maximum 16 points/day
  - Part-time nurses: Minimum 25 points/week, maximum 16 points/day

### 🗺️ Route Optimization
- **Mapbox Integration**: Real-time route optimization using Mapbox APIs
- **Traffic-Aware Routing**: Consider real-time traffic conditions
- **Distance Calculation**: Accurate distance calculations using Mapbox Directions API
- **Time Estimation**: Precise travel time estimates
- **Real-time Updates**: Update routes based on patient availability changes

### 📊 Dashboard & Analytics
- **Real-time Statistics**: View total nurses, active nurses, scheduled visits, and unassigned visits
- **Date Navigation**: Browse schedules by date with easy navigation
- **Search Functionality**: Search through visits and nurses
- **Visual Indicators**: Color-coded status indicators and point displays

## Technology Stack

- **Frontend**: Next.js 15, React 18, TypeScript
- **Styling**: Tailwind CSS
- **Database**: SQLite with Prisma ORM
- **Forms**: React Hook Form with Zod validation
- **Icons**: Lucide React
- **Date Handling**: date-fns
- **Maps & Geocoding**: Mapbox API
- **Route Optimization**: Mapbox Directions & Optimization APIs

## Prerequisites

- Node.js 18.18.2 or higher
- npm or yarn package manager
- Mapbox account and access token

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd omnia-scheduler
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up Mapbox**
   - Create a Mapbox account at [https://account.mapbox.com/](https://account.mapbox.com/)
   - Generate an access token from your account dashboard
   - The token should have access to:
     - Geocoding API
     - Directions API
     - Optimization API

4. **Set up environment variables**
   Create a `.env.local` file in the root directory:
   ```env
   DATABASE_URL="file:./dev.db"
   NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN="your_mapbox_access_token_here"
   ```

5. **Set up the database**
   ```bash
   npx prisma generate
   npx prisma db push
   ```

6. **Start the development server**
   ```bash
   npm run dev
   ```

7. **Open your browser**
   Navigate to [http://localhost:3000](http://localhost:3000)

## Mapbox Features

### Geocoding
- **Real-time address validation** and geocoding
- **Las Vegas area bounding box** for improved accuracy
- **Fallback coordinates** if geocoding fails
- **Auto-complete suggestions** for addresses

### Route Optimization
- **Multi-stop route optimization** using Mapbox Optimization API
- **Traffic-aware routing** with real-time conditions
- **Accurate distance and time calculations**
- **Fallback to nearest neighbor algorithm** if Mapbox fails

### Benefits of Mapbox
- **Better pricing** compared to Google Maps
- **Superior geocoding accuracy** for US addresses
- **Advanced route optimization** algorithms
- **Real-time traffic data** integration
- **Customizable map styling**

## Database Schema

### Nurses Table
- `id`: Unique identifier
- `name`: Nurse's full name
- `email`: Email address (unique)
- `phone`: Phone number
- `homeAddress`: Home address
- `homeLatitude` & `homeLongitude`: GPS coordinates
- `isFullTime`: Boolean for employment type
- `isActive`: Boolean for availability status

### Visits Table
- `id`: Unique identifier
- `patientName`: Patient's name
- `patientAddress`: Visit address
- `patientLatitude` & `patientLongitude`: GPS coordinates
- `visitDate` & `visitTime`: Scheduled date and time
- `recommendedTime`: Optional user-recommended time
- `isNewAdmit`: Boolean for visit type
- `points`: Point value (4 for new admit, 1 for revisit)
- `assignedNurseId`: Foreign key to assigned nurse
- `status`: Visit status

### Schedules Table
- `id`: Unique identifier
- `nurseId`: Foreign key to nurse
- `date`: Schedule date
- `isAvailable`: Boolean for availability
- `startTime` & `endTime`: Available time window

### Points Table
- `id`: Unique identifier
- `nurseId`: Foreign key to nurse
- `visitId`: Foreign key to visit
- `points`: Point value
- `date`: Point date

## API Endpoints

### Nurses
- `GET /api/nurses` - Get all active nurses
- `POST /api/nurses` - Create a new nurse

### Visits
- `GET /api/visits` - Get visits with optional filters (date, nurseId, status)
- `POST /api/visits` - Create a new visit

### Scheduling
- `POST /api/scheduling/recommendations` - Get nurse recommendations for a visit
- `POST /api/scheduling/route-optimization` - Optimize nurse route for a date

## Usage Guide

### Adding a New Nurse
1. Navigate to the dashboard
2. Click "Add Nurse"
3. Fill in nurse details including home address
4. The system will automatically geocode the address using Mapbox
5. Set employment type (full-time/part-time)
6. Save the nurse profile

### Creating a Visit
1. Click "New Visit" on the dashboard
2. Enter patient information and address
3. The system will automatically geocode and validate the address
4. Select visit date
5. Optionally specify a recommended time (or let the system choose)
6. Choose visit type (new admit or revisit)
7. Add optional notes
8. The system will automatically calculate optimal timing

### Assigning Nurses
1. Find an unassigned visit in the visits list
2. Click "Assign Nurse"
3. Review the AI-generated recommendations
4. Consider factors like distance, points, and availability
5. Click "Assign Nurse" on your preferred recommendation

### Route Optimization
1. Select a nurse and date
2. View their scheduled visits
3. The system will calculate the optimal route using Mapbox
4. Review estimated travel time and distance
5. Update routes as needed based on patient availability

## Future Enhancements

- **Interactive Maps**: Embed Mapbox maps for visual route display
- **Mobile App**: React Native app for nurses in the field
- **Real-time Updates**: WebSocket integration for live updates
- **Advanced Analytics**: Detailed reporting and insights
- **Patient Portal**: Patient-facing interface for scheduling preferences
- **Integration APIs**: Connect with existing healthcare systems
- **Traffic Alerts**: Real-time traffic notifications for route changes

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions, please contact the development team or create an issue in the repository.

---

**OmniaCare Scheduler** - Streamlining home health care in Las Vegas and Southern Nevada with intelligent scheduling and route optimization.
