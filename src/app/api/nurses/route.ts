import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const nurseSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone is required'),
  homeAddress: z.string().min(1, 'Home address is required'),
  homeLatitude: z.number().min(-90).max(90),
  homeLongitude: z.number().min(-180).max(180),
  isFullTime: z.boolean().default(false),
  isActive: z.boolean().default(true),
})

export async function GET() {
  try {
    const nurses = await prisma.nurse.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    })
    
    return NextResponse.json(nurses)
  } catch (error) {
    console.error('Error fetching nurses:', error)
    return NextResponse.json(
      { error: 'Failed to fetch nurses' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const validatedData = nurseSchema.parse(body)
    
    const nurse = await prisma.nurse.create({
      data: validatedData,
    })
    
    return NextResponse.json(nurse, { status: 201 })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.errors },
        { status: 400 }
      )
    }
    
    console.error('Error creating nurse:', error)
    return NextResponse.json(
      { error: 'Failed to create nurse' },
      { status: 500 }
    )
  }
}
