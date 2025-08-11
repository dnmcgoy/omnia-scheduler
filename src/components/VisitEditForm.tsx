'use client'

import { useState, useEffect } from 'react'
import { X, Clock, User, FileText } from 'lucide-react'
import AddressAutocomplete from './AddressAutocomplete'
import { Visit } from '@/types'

interface VisitEditFormProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (data: any) => void
  visit: Visit | null
}

export default function VisitEditForm({ isOpen, onClose, onSubmit, visit }: VisitEditFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    patientName: '',
    patientAddress: '',
    visitDate: '',
    visitTime: '',
    recommendedTime: '',
    isNewAdmit: false,
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [coordinates, setCoordinates] = useState<{ lat: number; lng: number } | null>(null)

  // Initialize form data when visit prop changes
  useEffect(() => {
    if (visit) {
      setFormData({
        patientName: visit.patientName,
        patientAddress: visit.patientAddress,
        visitDate: new Date(visit.visitDate).toISOString().split('T')[0],
        visitTime: visit.visitTime,
        recommendedTime: visit.recommendedTime || '',
        isNewAdmit: visit.isNewAdmit,
        notes: visit.notes || '',
      })
      setCoordinates({
        lat: visit.patientLatitude,
        lng: visit.patientLongitude,
      })
      setErrors({})
    }
  }, [visit])

  const validateForm = () => {
    const newErrors: Record<string, string> = {}
    
    if (!formData.patientName.trim()) {
      newErrors.patientName = 'Patient name is required'
    }
    
    if (!formData.patientAddress.trim()) {
      newErrors.patientAddress = 'Patient address is required'
    }
    
    if (!formData.visitDate) {
      newErrors.visitDate = 'Visit date is required'
    }
    
    if (!formData.visitTime) {
      newErrors.visitTime = 'Visit time is required'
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
        patientLatitude: coordinates.lat,
        patientLongitude: coordinates.lng,
      })

      onClose()
    } catch (error) {
      console.error('Error updating visit:', error)
      alert('Error updating visit. Please try again.')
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
    handleInputChange('patientAddress', address)
    setCoordinates(coords || null)
  }

  if (!isOpen || !visit) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Edit Visit</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            {/* Patient Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <User className="w-4 h-4 inline mr-1" />
                Patient Name
              </label>
              <input
                type="text"
                value={formData.patientName}
                onChange={(e) => handleInputChange('patientName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
                placeholder="Enter patient name"
              />
              {errors.patientName && (
                <p className="text-red-600 text-sm mt-1">{errors.patientName}</p>
              )}
            </div>

            {/* Patient Address with Autocomplete */}
            <AddressAutocomplete
              value={formData.patientAddress}
              onChange={handleAddressChange}
              placeholder="Enter patient address"
              label="Patient Address"
              error={errors.patientAddress}
            />

            {/* Visit Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Clock className="w-4 h-4 inline mr-1" />
                Visit Date
              </label>
              <input
                type="date"
                value={formData.visitDate}
                onChange={(e) => handleInputChange('visitDate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
              {errors.visitDate && (
                <p className="text-red-600 text-sm mt-1">{errors.visitDate}</p>
              )}
            </div>

            {/* Visit Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Clock className="w-4 h-4 inline mr-1" />
                Visit Time
              </label>
              <input
                type="time"
                value={formData.visitTime}
                onChange={(e) => handleInputChange('visitTime', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
              {errors.visitTime && (
                <p className="text-red-600 text-sm mt-1">{errors.visitTime}</p>
              )}
            </div>

            {/* Recommended Time */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <Clock className="w-4 h-4 inline mr-1" />
                Recommended Time (Optional)
              </label>
              <input
                type="time"
                value={formData.recommendedTime}
                onChange={(e) => handleInputChange('recommendedTime', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
              />
              <p className="text-sm text-gray-600 mt-1">
                Optional recommended time for future scheduling
              </p>
            </div>

            {/* New Admit Checkbox */}
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={formData.isNewAdmit}
                onChange={(e) => handleInputChange('isNewAdmit', e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <label className="ml-2 block text-sm text-gray-900">
                New Admit (4 points)
              </label>
            </div>

            {!formData.isNewAdmit && (
              <p className="text-sm text-gray-600 bg-blue-50 p-2 rounded">
                Revisit visits are worth 1 point
              </p>
            )}

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <FileText className="w-4 h-4 inline mr-1" />
                Notes (Optional)
              </label>
              <textarea
                value={formData.notes}
                onChange={(e) => handleInputChange('notes', e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 bg-white"
                placeholder="Additional notes about the visit"
              />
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
                {isSubmitting ? 'Updating...' : 'Update Visit'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
