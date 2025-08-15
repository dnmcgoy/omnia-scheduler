'use client'

import { useState, useEffect } from 'react'
import { X, Calendar, Users, Check, X as XIcon } from 'lucide-react'
import { format, startOfWeek, addDays, isSameDay } from 'date-fns'
import { Nurse } from '@/types'

interface WeeklyScheduleProps {
  isOpen: boolean
  onClose: () => void
  currentDate: Date
}

interface DaySchedule {
  date: Date
  nurses: string[] // Array of nurse IDs assigned to this day
}

export default function WeeklySchedule({ isOpen, onClose, currentDate }: WeeklyScheduleProps) {
  const [nurses, setNurses] = useState<Nurse[]>([])
  const [weeklySchedule, setWeeklySchedule] = useState<DaySchedule[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Generate week dates (Monday to Sunday)
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const startOfCurrentWeek = startOfWeek(currentDate, { weekStartsOn: 1 }) // Monday
    return addDays(startOfCurrentWeek, i)
  })

  // Fetch nurses and existing schedules
  useEffect(() => {
    if (isOpen) {
      fetchNurses()
      fetchWeeklySchedule()
    }
  }, [isOpen, currentDate])

  const fetchNurses = async () => {
    try {
      const response = await fetch('/api/nurses')
      if (response.ok) {
        const nursesData = await response.json()
        setNurses(nursesData)
      }
    } catch (error) {
      console.error('Error fetching nurses:', error)
    }
  }

  const fetchWeeklySchedule = async () => {
    setLoading(true)
    try {
      const startDate = format(weekDates[0], 'yyyy-MM-dd')
      const endDate = format(weekDates[6], 'yyyy-MM-dd')
      
      const response = await fetch(`/api/schedules/weekly?startDate=${startDate}&endDate=${endDate}`)
      if (response.ok) {
        const scheduleData = await response.json()
        
        // Initialize weekly schedule with empty arrays for each day
        const initialSchedule = weekDates.map(date => ({
          date,
          nurses: []
        }))
        
        // Populate with existing assignments
        scheduleData.forEach((assignment: any) => {
          const dayIndex = weekDates.findIndex(weekDate => 
            isSameDay(new Date(assignment.date), weekDate)
          )
          if (dayIndex !== -1) {
            initialSchedule[dayIndex].nurses.push(assignment.nurseId)
          }
        })
        
        setWeeklySchedule(initialSchedule)
      }
    } catch (error) {
      console.error('Error fetching weekly schedule:', error)
      // Initialize with empty schedule if fetch fails
      setWeeklySchedule(weekDates.map(date => ({
        date,
        nurses: []
      })))
    } finally {
      setLoading(false)
    }
  }

  const toggleNurseAssignment = (dayIndex: number, nurseId: string) => {
    setWeeklySchedule(prev => {
      const newSchedule = [...prev]
      const daySchedule = { ...newSchedule[dayIndex] }
      
      if (daySchedule.nurses.includes(nurseId)) {
        // Remove nurse from this day
        daySchedule.nurses = daySchedule.nurses.filter(id => id !== nurseId)
      } else {
        // Add nurse to this day
        daySchedule.nurses = [...daySchedule.nurses, nurseId]
      }
      
      newSchedule[dayIndex] = daySchedule
      return newSchedule
    })
  }

  const saveWeeklySchedule = async () => {
    setSaving(true)
    try {
      const response = await fetch('/api/schedules/weekly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weekStart: format(weekDates[0], 'yyyy-MM-dd'),
          schedule: weeklySchedule.map(day => ({
            date: format(day.date, 'yyyy-MM-dd'),
            nurseIds: day.nurses
          }))
        })
      })
      
      if (response.ok) {
        alert('Weekly schedule saved successfully!')
        onClose()
      } else {
        const error = await response.json()
        alert(`Error saving schedule: ${error.error}`)
      }
    } catch (error) {
      console.error('Error saving weekly schedule:', error)
      alert('Error saving weekly schedule. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const getDayName = (date: Date) => {
    return format(date, 'EEE')
  }

  const getDayNumber = (date: Date) => {
    return format(date, 'd')
  }

  const isToday = (date: Date) => {
    return isSameDay(date, new Date())
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl max-w-6xl w-full mx-4 max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center space-x-3">
            <Calendar className="w-6 h-6 text-blue-600 dark:text-blue-400" />
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Weekly Schedule
            </h2>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-auto max-h-[calc(90vh-140px)]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-gray-500 dark:text-gray-400">Loading schedule...</div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Week Header */}
              <div className="text-center">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                  {format(weekDates[0], 'MMMM d')} - {format(weekDates[6], 'MMMM d, yyyy')}
                </h3>
              </div>

              {/* Schedule Grid */}
              <div className="grid grid-cols-8 gap-4">
                {/* Header Row */}
                <div className="font-medium text-gray-700 dark:text-gray-300">
                  <Users className="w-5 h-5 mb-2" />
                  Nurses
                </div>
                {weekDates.map((date, index) => (
                  <div
                    key={index}
                    className={`text-center p-2 rounded-lg ${
                      isToday(date)
                        ? 'bg-blue-100 dark:bg-blue-900 border-2 border-blue-500'
                        : 'bg-gray-50 dark:bg-gray-700'
                    }`}
                  >
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      {getDayName(date)}
                    </div>
                    <div className={`text-lg font-bold ${
                      isToday(date) ? 'text-blue-600 dark:text-blue-400' : 'text-gray-700 dark:text-gray-300'
                    }`}>
                      {getDayNumber(date)}
                    </div>
                  </div>
                ))}

                {/* Nurse Rows */}
                {nurses.map((nurse) => (
                  <div key={nurse.id} className="contents">
                    <div className="flex items-center p-2 border-b border-gray-200 dark:border-gray-600">
                      <div className="flex-1">
                        <div className="font-medium text-gray-900 dark:text-white">
                          {nurse.name}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {nurse.isFullTime ? 'Full-time' : 'Part-time'}
                        </div>
                      </div>
                    </div>
                    
                    {weekDates.map((date, dayIndex) => {
                      const isAssigned = weeklySchedule[dayIndex]?.nurses.includes(nurse.id)
                      return (
                        <div
                          key={`${nurse.id}-${dayIndex}`}
                          className={`flex items-center justify-center p-2 border-b border-gray-200 dark:border-gray-600 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors ${
                            isAssigned ? 'bg-green-50 dark:bg-green-900' : ''
                          }`}
                          onClick={() => toggleNurseAssignment(dayIndex, nurse.id)}
                        >
                          {isAssigned ? (
                            <Check className="w-5 h-5 text-green-600 dark:text-green-400" />
                          ) : (
                            <XIcon className="w-5 h-5 text-gray-400 dark:text-gray-500" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </div>

              {/* Summary */}
              <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
                <h4 className="font-medium text-gray-900 dark:text-white mb-2">Weekly Summary</h4>
                <div className="grid grid-cols-7 gap-2 text-sm">
                  {weekDates.map((date, index) => {
                    const assignedCount = weeklySchedule[index]?.nurses.length || 0
                    return (
                      <div key={index} className="text-center">
                        <div className="font-medium text-gray-700 dark:text-gray-300">
                          {getDayName(date)}
                        </div>
                        <div className="text-gray-500 dark:text-gray-400">
                          {assignedCount} nurse{assignedCount !== 1 ? 's' : ''}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end space-x-3 p-6 border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={saveWeeklySchedule}
            disabled={saving}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {saving ? 'Saving...' : 'Save Schedule'}
          </button>
        </div>
      </div>
    </div>
  )
}
