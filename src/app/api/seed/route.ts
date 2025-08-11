import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function POST() {
  try {
    // Clear existing data
    await prisma.point.deleteMany()
    await prisma.visit.deleteMany()
    await prisma.schedule.deleteMany()
    await prisma.nurse.deleteMany()

    // Create sample nurses
    const nurses = await Promise.all([
      prisma.nurse.create({
        data: {
          name: 'Sarah Johnson',
          email: 'sarah.johnson@omniacare.com',
          phone: '(702) 555-0101',
          homeAddress: '1234 Las Vegas Blvd, Las Vegas, NV 89101',
          homeLatitude: 36.1699,
          homeLongitude: -115.1398,
          isFullTime: true,
          isActive: true,
        },
      }),
      prisma.nurse.create({
        data: {
          name: 'Michael Chen',
          email: 'michael.chen@omniacare.com',
          phone: '(702) 555-0102',
          homeAddress: '5678 Sahara Ave, Las Vegas, NV 89102',
          homeLatitude: 36.1445,
          homeLongitude: -115.1601,
          isFullTime: true,
          isActive: true,
        },
      }),
      prisma.nurse.create({
        data: {
          name: 'Emily Rodriguez',
          email: 'emily.rodriguez@omniacare.com',
          phone: '(702) 555-0103',
          homeAddress: '9012 Flamingo Rd, Las Vegas, NV 89103',
          homeLatitude: 36.1136,
          homeLongitude: -115.1728,
          isFullTime: false,
          isActive: true,
        },
      }),
      prisma.nurse.create({
        data: {
          name: 'David Thompson',
          email: 'david.thompson@omniacare.com',
          phone: '(702) 555-0104',
          homeAddress: '3456 Spring Mountain Rd, Las Vegas, NV 89104',
          homeLatitude: 36.1299,
          homeLongitude: -115.1856,
          isFullTime: false,
          isActive: true,
        },
      }),
    ])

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

    // Create sample visits for today
    const visits = await Promise.all([
      prisma.visit.create({
        data: {
          patientName: 'Margaret Wilson',
          patientAddress: '7890 Desert Inn Rd, Las Vegas, NV 89109',
          patientLatitude: 36.1089,
          patientLongitude: -115.1544,
          visitDate: today,
          visitTime: '09:00',
          isNewAdmit: true,
          points: 4,
          status: 'scheduled',
          notes: 'New patient, diabetic care',
        },
      }),
      prisma.visit.create({
        data: {
          patientName: 'Robert Davis',
          patientAddress: '2345 Tropicana Ave, Las Vegas, NV 89119',
          patientLatitude: 36.1024,
          patientLongitude: -115.1756,
          visitDate: today,
          visitTime: '10:30',
          isNewAdmit: false,
          points: 1,
          status: 'scheduled',
          notes: 'Wound care follow-up',
        },
      }),
      prisma.visit.create({
        data: {
          patientName: 'Helen Martinez',
          patientAddress: '4567 Charleston Blvd, Las Vegas, NV 89104',
          patientLatitude: 36.1589,
          patientLongitude: -115.1434,
          visitDate: today,
          visitTime: '11:00',
          isNewAdmit: true,
          points: 4,
          status: 'scheduled',
          notes: 'New patient, post-surgery care',
        },
      }),
      prisma.visit.create({
        data: {
          patientName: 'James Anderson',
          patientAddress: '6789 Eastern Ave, Las Vegas, NV 89123',
          patientLatitude: 36.0899,
          patientLongitude: -115.1234,
          visitDate: today,
          visitTime: '13:00',
          isNewAdmit: false,
          points: 1,
          status: 'scheduled',
          notes: 'Medication management',
        },
      }),
      prisma.visit.create({
        data: {
          patientName: 'Patricia Taylor',
          patientAddress: '8901 Maryland Pkwy, Las Vegas, NV 89119',
          patientLatitude: 36.0789,
          patientLongitude: -115.1344,
          visitDate: today,
          visitTime: '14:30',
          isNewAdmit: false,
          points: 1,
          status: 'scheduled',
          notes: 'Physical therapy follow-up',
        },
      }),
    ])

    return NextResponse.json({
      message: 'Sample data created successfully',
      nurses: nurses.length,
      visits: visits.length,
    })
  } catch (error) {
    console.error('Error seeding data:', error)
    return NextResponse.json(
      { error: 'Failed to seed data' },
      { status: 500 }
    )
  }
}
