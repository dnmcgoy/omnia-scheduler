'use client'

import { X, CheckCircle, AlertCircle, MapPin, Clock, Star } from 'lucide-react'

interface AssignmentResult {
  visitId: string
  nurseId: string
  nurseName: string
  score: number
  distance: number
  reasons: string[]
}

interface BulkAssignmentResultsProps {
  isOpen: boolean
  onClose: () => void
  results: {
    message: string
    assignments: AssignmentResult[]
    errors?: string[]
    totalVisits: number
    assignedCount: number
    errorCount: number
  } | null
}

export default function BulkAssignmentResults({
  isOpen,
  onClose,
  results,
}: BulkAssignmentResultsProps) {
  if (!isOpen || !results) return null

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

  // Ensure errors array exists
  const errors = results.errors || []
  const assignments = results.assignments || []

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-semibold text-gray-900">Bulk Assignment Results</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Summary */}
          <div className="bg-blue-50 rounded-lg p-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {results.totalVisits}
                </div>
                <div className="text-sm text-gray-600">Total Visits</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">
                  {results.assignedCount}
                </div>
                <div className="text-sm text-gray-600">Successfully Assigned</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600">
                  {results.errorCount}
                </div>
                <div className="text-sm text-gray-600">Failed Assignments</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {results.totalVisits > 0 ? Math.round((results.assignedCount / results.totalVisits) * 100) : 0}%
                </div>
                <div className="text-sm text-gray-600">Success Rate</div>
              </div>
            </div>
          </div>

          {/* Success Message */}
          {results.message && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
              <div className="flex items-center">
                <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                <p className="text-green-800 font-medium">{results.message}</p>
              </div>
            </div>
          )}

          {/* Successful Assignments */}
          {assignments.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                Successful Assignments ({assignments.length})
              </h3>
              <div className="space-y-3">
                {assignments.map((assignment, index) => (
                  <div key={assignment.visitId} className="border border-green-200 rounded-lg p-4 bg-green-50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center space-x-3">
                        <span className="text-sm font-medium text-gray-900">
                          Assignment #{index + 1}
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getScoreColor(assignment.score)}`}>
                          {getScoreLabel(assignment.score)} Match
                        </span>
                        <span className="text-sm text-gray-500">
                          Score: {assignment.score}
                        </span>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-600 mb-3">
                      <div className="flex items-center space-x-2">
                        <MapPin className="w-4 h-4" />
                        <span>{assignment.distance.toFixed(1)} miles away</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Star className="w-4 h-4" />
                        <span>Assigned to: {assignment.nurseName}</span>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-medium text-gray-900 mb-1">Assignment reasons:</h4>
                      <ul className="text-sm text-gray-600 space-y-1">
                        {assignment.reasons.map((reason, idx) => (
                          <li key={idx} className="flex items-center space-x-2">
                            <CheckCircle className="w-3 h-3 text-green-500" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Errors */}
          {errors.length > 0 && (
            <div>
              <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center">
                <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                Failed Assignments ({errors.length})
              </h3>
              <div className="space-y-2">
                {errors.map((error, index) => (
                  <div key={index} className="bg-red-50 border border-red-200 rounded-lg p-3">
                    <div className="flex items-center">
                      <AlertCircle className="w-4 h-4 text-red-600 mr-2" />
                      <span className="text-red-800 text-sm">{error}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Close Button */}
          <div className="mt-6 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
