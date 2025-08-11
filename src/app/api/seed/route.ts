import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { MapboxService } from '@/lib/mapbox'

export async function POST() {
  try {
    // Clear existing data
    await prisma.point.deleteMany()
    await prisma.visit.deleteMany()
    await prisma.schedule.deleteMany()
    await prisma.nurse.deleteMany()

    // Create sample nurses with proper geocoding
    const nurseData = [
      {
        name: 'Sarah Johnson',
        email: 'sarah.johnson@omniacare.com',
        phone: '(702) 555-0101',
        homeAddress: '1234 Las Vegas Blvd, Las Vegas, NV 89101',
        isFullTime: true,
        isActive: true,
      },
      {
        name: 'Mike Rodriguez',
        email: 'mike.rodriguez@omniacare.com',
        phone: '(702) 555-1002',
        homeAddress: '789 South Durango Dr, Las Vegas, NV 89113',
        isFullTime: true,
        isActive: true,
      },
      {
        name: 'Lisa Chen',
        email: 'lisa.chen@omniacare.com',
        phone: '(702) 555-1003',
        homeAddress: '456 Aliante Blvd, North Las Vegas, NV 89084',
        isFullTime: false,
        isActive: true,
      },
    ]

    // Geocode nurse addresses
    const nurses = await Promise.all(
      nurseData.map(async (nurseData) => {
        const geocoded = await MapboxService.geocodeAddress(nurseData.homeAddress)
        if (!geocoded) {
          throw new Error(`Failed to geocode address: ${nurseData.homeAddress}`)
        }
        
        return prisma.nurse.create({
          data: {
            ...nurseData,
            homeLatitude: geocoded.lat,
            homeLongitude: geocoded.lng,
          },
        })
      })
    )

    // Create sample schedules for today
    const today = new Date()
    await Promise.all(
      nurses.map(nurse =>
        prisma.schedule.create({
          data: {
            nurseId: nurse.id,
            date: today,
            isAvailable: true,
            startTime: '08:00',
            endTime: '17:00',
          },
        })
      )
    )

    // Create sample visits with proper geocoding
    const visitData = [
      {
        patientName: 'Patient Henderson East',
        patientAddress: '1111 Boulder Hwy, Henderson, NV 89015',
        visitTime: '09:00',
        visitType: 'new-admit',
        status: 'scheduled',
        notes: 'New patient, diabetic care',
      },
      {
        patientName: 'Patient Summerlin',
        patientAddress: '2222 Charleston Blvd, Las Vegas, NV 89135',
        visitTime: '10:30',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Wound care follow-up',
      },
      {
        patientName: 'Patient Centennial Hills',
        patientAddress: '3333 Centennial Pkwy, Las Vegas, NV 89149',
        visitTime: '11:00',
        isNewAdmit: true,
        points: 4,
        status: 'scheduled',
        notes: 'New patient, post-surgery care',
      },
      {
        patientName: 'Patient Green Valley',
        patientAddress: '4444 Green Valley Pkwy, Henderson, NV 89014',
        visitTime: '13:00',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Medication management',
      },
      {
        patientName: 'Patient Downtown',
        patientAddress: '5555 Fremont St, Las Vegas, NV 89101',
        visitTime: '14:30',
        visitType: 'roc',
        status: 'scheduled',
        notes: 'Resumption of care after hospitalization',
      },
      {
        patientName: 'Patient Strip',
        patientAddress: '6666 Las Vegas Blvd S, Las Vegas, NV 89119',
        visitTime: '15:00',
        isNewAdmit: true,
        points: 4,
        status: 'scheduled',
        notes: 'New patient, respiratory care',
      },
      {
        patientName: 'Patient Boulder City',
        patientAddress: '7777 Nevada Hwy, Boulder City, NV 89005',
        visitTime: '16:00',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Home health assessment',
      },
      {
        patientName: 'Patient Anthem',
        patientAddress: '8888 Anthem Pkwy, Henderson, NV 89052',
        visitTime: '08:30',
        isNewAdmit: true,
        points: 4,
        status: 'scheduled',
        notes: 'New patient, cardiac care',
      },
      {
        patientName: 'Patient Seven Hills',
        patientAddress: '9999 Seven Hills Dr, Henderson, NV 89052',
        visitTime: '09:30',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Wound dressing change',
      },
      {
        patientName: 'Patient Mountains Edge',
        patientAddress: '1111 Blue Diamond Rd, Las Vegas, NV 89178',
        visitTime: '10:00',
        isNewAdmit: true,
        points: 4,
        status: 'scheduled',
        notes: 'New patient, palliative care',
      },
      {
        patientName: 'Patient Rhodes Ranch',
        patientAddress: '2222 Rhodes Ranch Pkwy, Las Vegas, NV 89113',
        visitTime: '11:30',
        visitType: 'recert',
        status: 'scheduled',
        notes: '60-day recertification visit',
      },
      {
        patientName: 'Patient Silverado Ranch',
        patientAddress: '3333 Silverado Ranch Blvd, Las Vegas, NV 89183',
        visitTime: '12:00',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Blood pressure check',
      },
      {
        patientName: 'Patient Enterprise',
        patientAddress: '4444 Sunset Rd, Las Vegas, NV 89120',
        visitTime: '13:30',
        isNewAdmit: true,
        points: 4,
        status: 'scheduled',
        notes: 'New patient, wound care',
      },
      {
        patientName: 'Patient Paradise',
        patientAddress: '5555 Paradise Rd, Las Vegas, NV 89109',
        visitTime: '14:00',
        isNewAdmit: false,
        points: 1,
        status: 'scheduled',
        notes: 'Physical therapy session',
      },
      {
        patientName: 'Patient Winchester',
        patientAddress: '6666 Desert Inn Rd, Las Vegas, NV 89109',
        visitTime: '15:30',
        visitType: 'roc',
        status: 'scheduled',
        notes: 'Resumption of care after surgery',
      },
    ]

    // Geocode visit addresses
    const visits = await Promise.all(
      visitData.map(async (visitData) => {
        const geocoded = await MapboxService.geocodeAddress(visitData.patientAddress)
        if (!geocoded) {
          throw new Error(`Failed to geocode address: ${visitData.patientAddress}`)
        }
        
                       // Calculate points based on visit type
               const pointsMap = {
                 'new-admit': 4,
                 'revisit': 1,
                 'roc': 4,
                 'recert': 3,
               }
               const points = pointsMap[visitData.visitType]
               const isNewAdmit = visitData.visitType === 'new-admit'
               
               return prisma.visit.create({
                 data: {
                   ...visitData,
                   patientLatitude: geocoded.lat,
                   patientLongitude: geocoded.lng,
                   visitDate: today,
                   points: points,
                   isNewAdmit: isNewAdmit,
                 },
               })
      })
    )

    return NextResponse.json({
      message: 'Sample data created successfully with proper geocoding',
      nurses: nurses.length,
      visits: visits.length,
    })
  } catch (error) {
    console.error('Error seeding data:', error)
    return NextResponse.json(
      { error: 'Failed to seed data', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
