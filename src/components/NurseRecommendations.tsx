'use client'

import { useState, useEffect } from 'react'
import { User, MapPin, Clock, Star, CheckCircle } from 'lucide-react'
import { NurseRecommendation, Visit } from '@/types'

interface NurseRecommendationsProps {
  visit: Visit | null
  isOpen: boolean
  onClose: () => void
  onAssignNurse: (visitId: string, nurseId: string) => void
}

export default function NurseRecommendations({
  visit,
  isOpen,
  onClose,
  onAssignNurse,
}: NurseRecommendationsProps) {
  const [recommendations, setRecommendations] = useState<NurseRecommendation[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen && visit) {
      fetchRecommendations()
    }
  }, [isOpen, visit])

  const fetchRecommendations = async () => {
    if (!visit) return
    
    setLoading(true)
    try {
      const response = await fetch('/api/scheduling/recommendations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          visitId: visit.id,
          date: new Date(visit.visitDate).toISOString().split('T')[0],
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setRecommendations(data)
      } else {
        console.error('Failed to fetch recommendations')
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error)
    } finally {
      setLoading(false)
    }
  }

  const getScoreColor = (score: number) => {
    if (score >= 150) return 'text-green-600 bg-green-100'
    if (score >= 100) return 'text-blue-600 bg-blue-100'
    if (score >= 50) return 'text-yellow-600 bg-yellow-100'
    return 'text-red-600 bg-red-100'
  }

  const getScoreLabel = (score: number) => {
    if (score >= 150) return 'Excellent'
    if (score >= 100) return 'Good'
    if (score >= 50) return 'Fair'
    return 'Poor'
  }

  if (!isOpen || !visit) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Nurse Recommendations</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              ×
            </button>
          </div>

          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-600 mt-2">Analyzing nurse availability and constraints...</p>
            </div>
          ) : recommendations.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-600">No suitable nurses found for this visit.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {recommendations.map((recommendation, index) => (
                <div
                  key={recommendation.nurseId}
                  className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <h3 className="text-lg font-medium text-gray-900">
                          {recommendation.nurse.name}
                        </h3>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getScoreColor(recommendation.score)}`}>
                          {getScoreLabel(recommendation.score)} Match
                        </span>
                        <span className="text-sm text-gray-500">
                          Score: {recommendation.score}
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600">
                        <div className="flex items-center space-x-2">
                          <MapPin className="w-4 h-4" />
                          <span>{recommendation.estimatedDistance.toFixed(1)} miles away</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Clock className="w-4 h-4" />
                          <span>{recommendation.currentPoints} points today</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Star className="w-4 h-4" />
                          <span>{recommendation.weeklyPoints} points this week</span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <User className="w-4 h-4" />
                          <span>{recommendation.nurse.isFullTime ? 'Full Time' : 'Part Time'}</span>
                        </div>
                      </div>
                      
                      <div className="mt-3">
                        <h4 className="text-sm font-medium text-gray-900 mb-1">Why this nurse is recommended:</h4>
                        <ul className="text-sm text-gray-600 space-y-1">
                          {recommendation.reasons.map((reason, idx) => (
                            <li key={idx} className="flex items-center space-x-2">
                              <CheckCircle className="w-3 h-3 text-green-500" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    
                    <div className="ml-6">
                      <button
                        onClick={() => onAssignNurse(visit.id, recommendation.nurseId)}
                        className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        Assign Nurse
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
