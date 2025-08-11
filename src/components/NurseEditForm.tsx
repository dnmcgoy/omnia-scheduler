'use client'

import { useState, useEffect } from 'react'
import { X, User, Mail, Phone, Briefcase } from 'lucide-react'
import AddressAutocomplete from './AddressAutocomplete'
import { Nurse } from '@/types'

interface NurseEditFormProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  nurse: Nurse | null
}

export default function NurseEditForm({ isOpen, onClose, onSubmit, nurse }: NurseEditFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    homeAddress: '',
    isFullTime: false,
    isActive: true,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null)

  // Initialize form data when nurse prop changes
  useEffect(() => {
    if (nurse) {
      setFormData({
        name: nurse.name,
        email: nurse.email,
        phone: nurse.phone,
        homeAddress: nurse.homeAddress,
        isFullTime: nurse.isFullTime,
        isActive: nurse.isActive,
      })
      setCoordinates({
        lat: nurse.homeLatitude,
        lng: nurse.homeLongitude,
      })
      setErrors({})
    }
  }, [nurse])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.name.trim()) {
      newErrors.name = 'Name is required'
    }
    
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required'
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = 'Invalid email address'
    }
    
    if (!formData.phone.trim()) {
      newErrors.phone = 'Phone number is required'
    }
    
    if (!formData.homeAddress.trim()) {
      newErrors.homeAddress = 'Home address is required'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      return
    }
    
    if (!coordinates) {
      alert('Please select a valid address from the suggestions.')
      return
    }
    
    setIsSubmitting(true)
    try {
      await onSubmit({
        ...formData,
        homeLatitude: coordinates.lat,
        homeLongitude: coordinates.lng,
      })

      onClose()
    } catch (error) {
      console.error('Error updating nurse:', error)
      alert('Error updating nurse. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const handleAddressChange = (address: string, coords?: { lat: number; lng: number }) => {
    handleInputChange('homeAddress', address)
    setCoordinates(coords || null)
  }

  if (!isOpen || !nurse) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Edit Nurse</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            {/* Nurse Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <User className="w-4 h-4 inline mr-1" />
                Full Name
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
                placeholder="Enter nurse's full name"
              />
              {errors.name && (
                <p className="text-red-600 text-sm mt-1">{errors.name}</p>
              )}
            </div>

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Mail className="w-4 h-4 inline mr-1" />
                Email Address
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
                placeholder="Enter email address"
              />
              {errors.email && (
                <p className="text-red-600 text-sm mt-1">{errors.email}</p>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Phone className="w-4 h-4 inline mr-1" />
                Phone Number
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
                placeholder="Enter phone number"
              />
              {errors.phone && (
                <p className="text-red-600 text-sm mt-1">{errors.phone}</p>
              )}
            </div>

            {/* Home Address with Autocomplete */}
            <AddressAutocomplete
              value={formData.homeAddress}
              onChange={handleAddressChange}
              placeholder="Enter home address"
              label="Home Address"
              error={errors.homeAddress}
            />

            {/* Employment Type */}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">
                <Briefcase className="w-4 h-4 inline mr-1" />
                Employment Type
              </label>
              <div className="space-y-2">
                <label className="flex items-center">
                  <input
                    type="radio"
                    checked={!formData.isFullTime}
                    onChange={() => handleInputChange('isFullTime', false)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-900">Part Time</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    checked={formData.isFullTime}
                    onChange={() => handleInputChange('isFullTime', true)}
                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-900">Full Time</span>
                </label>
              </div>
            </div>

            {/* Active Status */}
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => handleInputChange('isActive', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                Active (Available for assignments)
              </label>
            </div>

            {/* Submit Button */}
            <div className="flex space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !coordinates}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Updating...' : 'Update Nurse'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
