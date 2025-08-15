import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const updateNurseSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(1, 'Phone number is required'),
  homeAddress: z.string().min(1, 'Home address is required'),
  homeLatitude: z.number(),
  homeLongitude: z.number(),
  isFullTime: z.boolean(),
  isActive: z.boolean(),
})

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json()
    const validatedData = updateNurseSchema.parse(body)
    
    // Check if nurse exists
    const existingNurse = await prisma.nurse.findUnique({
      where: { id },
    })
    
    if (!existingNurse) {
      return NextResponse.json(
        { error: 'Nurse not found' },
        { status: 404 }
      )
    }
    
    // Check if email is already taken by another nurse
    const emailConflict = await prisma.nurse.findFirst({
      where: {
        email: validatedData.email,
        id: { not: id },
      },
    })
    
    if (emailConflict) {
      return NextResponse.json(
        { error: 'Email address is already in use by another nurse' },
        { status: 400 }
      )
    }
    
    // Update the nurse
    const updatedNurse = await prisma.nurse.update({
      where: { id },
      data: {
        name: validatedData.name,
        email: validatedData.email,
        phone: validatedData.phone,
        homeAddress: validatedData.homeAddress,
        homeLatitude: validatedData.homeLatitude,
        homeLongitude: validatedData.homeLongitude,
        isFullTime: validatedData.isFullTime,
        isActive: validatedData.isActive,
        updatedAt: new Date(),
      },
    })
    
    return NextResponse.json(updatedNurse)
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Validation error', details: error.issues },
        { status: 400 }
      )
    }
    
    console.error('Error updating nurse:', error)
    return NextResponse.json(
      { error: 'Failed to update nurse' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    // Check if nurse exists
    const existingNurse = await prisma.nurse.findUnique({
      where: { id },
      include: {
        visits: true,
      },
    })
    
    if (!existingNurse) {
      return NextResponse.json(
        { error: 'Nurse not found' },
        { status: 404 }
      )
    }
    
    // Check if nurse has assigned visits
    if (existingNurse.visits.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete nurse with assigned visits. Please reassign or cancel visits first.' },
        { status: 400 }
      )
    }
    
    // Delete the nurse
    await prisma.nurse.delete({
      where: { id },
    })
    
    return NextResponse.json({ message: 'Nurse deleted successfully' })
  } catch (error) {
    console.error('Error deleting nurse:', error)
    return NextResponse.json(
      { error: 'Failed to delete nurse' },
      { status: 500 }
    )
  }
}
