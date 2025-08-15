'use client'

import { useState, useEffect } from 'react'
import { Calendar, Users, MapPin, Clock, Plus, Edit, Trash2, Route, UserCheck, Zap, Star, Moon, Sun } from 'lucide-react'
import { format, addDays, subDays } from 'date-fns'
import { Nurse, Visit } from '@/types'
import VisitForm from '@/components/VisitForm'
import NurseForm from '@/components/NurseForm'
import NurseEditForm from '@/components/NurseEditForm'
import VisitEditForm from '@/components/VisitEditForm'
import NurseRecommendations from '@/components/NurseRecommendations'
import RouteOptimization from '@/components/RouteOptimization'
import BulkAssignmentResults from '@/components/BulkAssignmentResults'
import VisitsMap from '@/components/VisitsMap'
import NurseRouteToggles from '@/components/NurseRouteToggles'
import WeeklySchedule from '@/components/WeeklySchedule'
import { getCurrentLasVegasDateObject, formatInLasVegasTime } from '@/lib/timezone-client'
import { UserButton } from '@clerk/nextjs'

export default function Dashboard() {
  const [currentDate, setCurrentDate] = useState(() => {
    // Initialize with current Las Vegas date
    return getCurrentLasVegasDateObject()
  })
  const [nurses, setNurses] = useState<Nurse[]>([])
  const [visits, setVisits] = useState<Visit[]>([])
  const [loading, setLoading] = useState(true)
  const [darkMode, setDarkMode] = useState(false)
  
  // Modal states
  const [showVisitForm, setShowVisitForm] = useState(false)
  const [showNurseForm, setShowNurseForm] = useState(false)
  const [showNurseEditForm, setShowNurseEditForm] = useState(false)
  const [showVisitEditForm, setShowVisitEditForm] = useState(false)
  const [showRecommendations, setShowRecommendations] = useState(false)
  const [showRouteOptimization, setShowRouteOptimization] = useState(false)
  const [showBulkAssignmentResults, setShowBulkAssignmentResults] = useState(false)
  const [showWeeklySchedule, setShowWeeklySchedule] = useState(false)
  
  // Selected items for editing
  const [selectedNurse, setSelectedNurse] = useState<Nurse | null>(null)
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null)
  const [selectedVisitForRecommendations, setSelectedVisitForRecommendations] = useState<Visit | null>(null)
  const [selectedNurseForRoute, setSelectedNurseForRoute] = useState<Nurse | null>(null)
  const [bulkAssignmentResults, setBulkAssignmentResults] = useState<any>(null)
  const [isBulkAssigning, setIsBulkAssigning] = useState(false)
  const [rollbackStatus, setRollbackStatus] = useState<any>(null)
  const [isRollbacking, setIsRollbacking] = useState(false)
  const [nurseRoutes, setNurseRoutes] = useState<Record<string, any>>({})
  const [nurseSchedules, setNurseSchedules] = useState<Record<string, boolean>>({})

  useEffect(() => {
    fetchData()
    checkRollbackStatus()
  }, [currentDate])

  // Initialize dark mode on component mount
  useEffect(() => {
    // Check localStorage first, then default to dark mode
    const savedDarkMode = localStorage.getItem('darkMode')
    const isDark = savedDarkMode !== null ? savedDarkMode === 'true' : true // Default to dark mode
    
    console.log('Initializing dark mode:', { savedDarkMode, isDark })
    
    setDarkMode(isDark)
    
    // Ensure DOM class matches state
    if (isDark) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [])

  // Simple dark mode toggle
  const toggleDarkMode = () => {
    const newDarkMode = !darkMode
    console.log('Toggling dark mode:', { current: darkMode, new: newDarkMode })
    
    // Update state
    setDarkMode(newDarkMode)
    
    // Update DOM class immediately
    if (newDarkMode) {
      document.documentElement.classList.add('dark')
      console.log('Added dark class. HTML classes:', document.documentElement.className)
    } else {
      document.documentElement.classList.remove('dark')
      console.log('Removed dark class. HTML classes:', document.documentElement.className)
    }
    
    // Save to localStorage
    localStorage.setItem('darkMode', newDarkMode.toString())
  }

  const fetchData = async () => {
    try {
      // Use timezone-aware date for API calls
      const dateString = formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
      
      const [nursesResponse, visitsResponse, schedulesResponse] = await Promise.all([
        fetch('/api/nurses'),
        fetch(`/api/visits?date=${dateString}`),
        fetch(`/api/schedules?date=${dateString}`)
      ])

      if (nursesResponse.ok && visitsResponse.ok && schedulesResponse.ok) {
        const [nursesData, visitsData, schedulesData] = await Promise.all([
          nursesResponse.json(),
          visitsResponse.json(),
          schedulesResponse.json()
        ])

        setNurses(nursesData)
        setVisits(visitsData)
        
        // Create a map of nurse schedules for this date
        const scheduleMap: Record<string, boolean> = {}
        schedulesData.forEach((schedule: any) => {
          scheduleMap[schedule.nurseId] = schedule.isAvailable
        })
        setNurseSchedules(scheduleMap)
      } else {
        console.error('Failed to fetch data')
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }

  const checkRollbackStatus = async () => {
    try {
      const response = await fetch('/api/rollback', { method: 'POST' })
      if (response.ok) {
        const status = await response.json()
        setRollbackStatus(status)
      }
    } catch (error) {
      console.error('Error checking rollback status:', error)
    }
  }

  const handleCreateVisit = async (visitData: any) => {
    try {
      const response = await fetch('/api/visits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(visitData),
      })
      
      if (response.ok) {
        await fetchData()
        setShowVisitForm(false)
      } else {
        const error = await response.json()
        alert(`Error creating visit: ${error.error}`)
      }
    } catch (error) {
      console.error('Error creating visit:', error)
      alert('Error creating visit')
    }
  }

  const handleCreateNurse = async (nurseData: any) => {
    try {
      const response = await fetch('/api/nurses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nurseData),
      })
      
      if (response.ok) {
        await fetchData()
        setShowNurseForm(false)
      } else {
        const error = await response.json()
        alert(`Error creating nurse: ${error.error}`)
      }
    } catch (error) {
      console.error('Error creating nurse:', error)
      alert('Error creating nurse')
    }
  }

  const handleUpdateNurse = async (nurseData: any) => {
    if (!selectedNurse) return
    
    try {
      const response = await fetch(`/api/nurses/${selectedNurse.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nurseData),
      })
      
      if (response.ok) {
        await fetchData()
        setSelectedNurse(null)
      } else {
        const error = await response.json()
        alert(`Error updating nurse: ${error.error}`)
      }
    } catch (error) {
      console.error('Error updating nurse:', error)
      alert('Error updating nurse')
    }
  }

  const handleUpdateVisit = async (visitData: any) => {
    if (!selectedVisit) return
    
    try {
      const response = await fetch(`/api/visits/${selectedVisit.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(visitData),
      })
      
      if (response.ok) {
        await fetchData()
        setSelectedVisit(null)
      } else {
        const error = await response.json()
        alert(`Error updating visit: ${error.error}`)
      }
    } catch (error) {
      console.error('Error updating visit:', error)
      alert('Error updating visit')
    }
  }

  const handleDeleteNurse = async (nurseId: string) => {
    if (!confirm('Are you sure you want to delete this nurse?')) return
    
    try {
      const response = await fetch(`/api/nurses/${nurseId}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        await fetchData()
      } else {
        const error = await response.json()
        alert(`Error deleting nurse: ${error.error}`)
      }
    } catch (error) {
      console.error('Error deleting nurse:', error)
      alert('Error deleting nurse')
    }
  }

  const handleDeleteVisit = async (visitId: string) => {
    if (!confirm('Are you sure you want to delete this visit?')) return
    
    try {
      const response = await fetch(`/api/visits/${visitId}`, {
        method: 'DELETE',
      })
      
      if (response.ok) {
        await fetchData()
      } else {
        const error = await response.json()
        alert(`Error deleting visit: ${error.error}`)
      }
    } catch (error) {
      console.error('Error deleting visit:', error)
      alert('Error deleting visit')
    }
  }

  const handleAssignNurse = async (visitId: string, nurseId: string) => {
    try {
      const response = await fetch(`/api/visits/${visitId}/assign`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nurseId }),
      })
      
      if (response.ok) {
        await fetchData()
      } else {
        const error = await response.json()
        alert(`Error assigning nurse: ${error.error}`)
      }
    } catch (error) {
      console.error('Error assigning nurse:', error)
      alert('Error assigning nurse')
    }
  }

  const handleBulkAssign = async () => {
    const unassignedVisits = visits.filter(visit => !visit.assignedNurseId)
    
    if (unassignedVisits.length === 0) {
      alert('No unassigned visits found for this date.')
      return
    }
    
    if (!confirm(`This will automatically assign ${unassignedVisits.length} unassigned visits to the best available nurses. Continue?`)) {
      return
    }
    
    setIsBulkAssigning(true)
    try {
      const response = await fetch('/api/scheduling/bulk-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd'),
          visitIds: unassignedVisits.map(v => v.id)
        }),
      })
      
      if (response.ok) {
        const results = await response.json()
        setBulkAssignmentResults(results)
        setShowBulkAssignmentResults(true)
        await fetchData()
      } else {
        const error = await response.json()
        alert(`Error bulk assigning: ${error.error}`)
      }
    } catch (error) {
      console.error('Error bulk assigning:', error)
      alert('Error bulk assigning')
    } finally {
      setIsBulkAssigning(false)
    }
  }

  const handleBulkRouteOptimization = async () => {
    try {
      const response = await fetch('/api/scheduling/bulk-route-optimization', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
        }),
      })
      
      if (response.ok) {
        const results = await response.json()
        setNurseRoutes(results.routes)
      } else {
        const error = await response.json()
        alert(`Error optimizing routes: ${error.error}`)
      }
    } catch (error) {
      console.error('Error optimizing routes:', error)
      alert('Error optimizing routes')
    }
  }

  const handleCreateSchedules = async () => {
    try {
      const response = await fetch('/api/schedules/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
        }),
      })
      
      if (response.ok) {
        await fetchData()
        alert('Schedules created successfully!')
      } else {
        const error = await response.json()
        alert(`Error creating schedules: ${error.error}`)
      }
    } catch (error) {
      console.error('Error creating schedules:', error)
      alert('Error creating schedules')
    }
  }

  const handleSaveRollbackState = async () => {
    try {
      const response = await fetch('/api/rollback/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
        }),
      })
      
      if (response.ok) {
        await checkRollbackStatus()
        alert('Rollback state saved successfully!')
      } else {
        const error = await response.json()
        alert(`Error saving rollback state: ${error.error}`)
      }
    } catch (error) {
      console.error('Error saving rollback state:', error)
      alert('Error saving rollback state')
    }
  }

  const handleRestoreRollbackState = async () => {
    if (!confirm('This will restore the previous state and lose all current changes. Continue?')) {
      return
    }
    
    setIsRollbacking(true)
    try {
      const response = await fetch('/api/rollback/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
        }),
      })
      
      if (response.ok) {
        await fetchData()
        await checkRollbackStatus()
        alert('Rollback completed successfully!')
      } else {
        const error = await response.json()
        alert(`Error restoring rollback state: ${error.error}`)
      }
    } catch (error) {
      console.error('Error restoring rollback state:', error)
      alert('Error restoring rollback state')
    } finally {
      setIsRollbacking(false)
    }
  }

  const handleEditNurse = (nurse: Nurse) => {
    setSelectedNurse(nurse)
    setShowNurseEditForm(true)
  }

  const handleEditVisit = (visit: Visit) => {
    setSelectedVisit(visit)
    setShowVisitEditForm(true)
  }

  const handleGetRecommendations = (visit: Visit) => {
    setSelectedVisitForRecommendations(visit)
    setShowRecommendations(true)
  }

  const handleViewRoute = (nurse: Nurse) => {
    setSelectedNurseForRoute(nurse)
    setShowRouteOptimization(true)
  }

  const handleToggleNurseRoute = (nurseId: string) => {
    setNurseRoutes(prev => ({
      ...prev,
      [nurseId]: prev[nurseId] ? null : prev[nurseId]
    }))
  }

  const getPointsColor = (points: number) => {
    return points === 4 ? 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200' : 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-300">Loading...</p>
        </div>
      </div>
    )
  }

  const activeNurses = nurses.filter(nurse => nurse.isActive)
  const unassignedVisits = visits.filter(visit => !visit.assignedNurseId)

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white">OmniaCare Scheduler</h1>
              <p className="text-gray-600 dark:text-gray-300">Home Health Care Management</p>
            </div>
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  console.log('Button clicked! Current darkMode:', darkMode)
                  toggleDarkMode()
                }}
                className="inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
              >
                {darkMode ? <Sun className="w-4 h-4 mr-2" /> : <Moon className="w-4 h-4 mr-2" />}
                {darkMode ? 'Light' : 'Dark'}
              </button>
              <UserButton afterSignOutUrl="/" />
              <button
                onClick={() => setShowNurseForm(true)}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Nurse
              </button>
              <button
                onClick={() => setShowVisitForm(true)}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-green-600 hover:bg-green-700"
              >
                <Plus className="w-4 h-4 mr-2" />
                New Visit
              </button>
              <button
                onClick={handleCreateSchedules}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Create Schedules
              </button>
              <button
                onClick={() => setShowWeeklySchedule(true)}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-purple-600 hover:bg-purple-700"
              >
                <Calendar className="w-4 h-4 mr-2" />
                Weekly Schedule
              </button>
              {unassignedVisits.length > 0 && (
                <button
                  onClick={handleBulkAssign}
                  disabled={isBulkAssigning}
                  className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Zap className="w-4 h-4 mr-2" />
                  {isBulkAssigning ? 'Assigning...' : `Auto-Assign (${unassignedVisits.length})`}
                </button>
              )}
              <button
                onClick={handleBulkRouteOptimization}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-indigo-600 hover:bg-indigo-700"
              >
                <Route className="w-4 h-4 mr-2" />
                Optimize Routes
              </button>
              <button
                onClick={handleSaveRollbackState}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-yellow-600 hover:bg-yellow-700"
              >
                💾 Save State
              </button>
              <button
                onClick={handleRestoreRollbackState}
                disabled={!rollbackStatus?.hasRollbackState || isRollbacking}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                🔄 {isRollbacking ? 'Rolling Back...' : 'Rollback'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Date Navigation */}
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => setCurrentDate(subDays(currentDate, 1))}
              className="inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 dark:text-white dark:hover:bg-gray-700"
            >
              ← Previous Day
            </button>
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              {format(currentDate, 'EEEE, MMMM d, yyyy')}
            </h2>
            <button
              onClick={() => setCurrentDate(addDays(currentDate, 1))}
              className="inline-flex items-center px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600"
            >
              Next Day →
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Nurses Column */}
          <div className="lg:col-span-1">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Nurses</h3>
                <span className="text-sm text-gray-500 dark:text-gray-400">{activeNurses.length} active</span>
              </div>
              <div className="space-y-3">
                {activeNurses.map(nurse => {
                  const nurseVisits = visits.filter(visit => visit.assignedNurseId === nurse.id)
                  const totalPoints = nurseVisits.reduce((sum, visit) => sum + visit.points, 0)
                  const isScheduled = nurseSchedules[nurse.id]
                  
                  return (
                    <div key={nurse.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-medium text-gray-900 dark:text-white">{nurse.name}</h4>
                        <span className={`px-2 py-1 text-xs rounded-full ${isScheduled ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'}`}>
                          {isScheduled ? 'Scheduled' : 'Not Scheduled'}
                        </span>
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                        <div className="flex items-center space-x-2">
                          <MapPin className="w-4 h-4" />
                          <span>{nurse.homeAddress}</span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-gray-600 dark:text-gray-300">
                          {nurseVisits.length} visits • {totalPoints / 2} pts
                        </span>
                        <div className="flex space-x-1">
                          <button
                            onClick={() => handleViewRoute(nurse)}
                            className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                            title="View Route"
                          >
                            <Route className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleEditNurse(nurse)}
                            className="p-1 text-gray-400 hover:text-blue-600 transition-colors"
                            title="Edit Nurse"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteNurse(nurse.id)}
                            className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                            title="Delete Nurse"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Visits Column */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Visits</h3>
                <span className="text-sm text-gray-500 dark:text-gray-400">{visits.length} total</span>
              </div>
              <div className="space-y-3">
                {visits.map(visit => {
                  const assignedNurse = nurses.find(nurse => nurse.id === visit.assignedNurseId)
                  
                  return (
                    <div key={visit.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center space-x-2">
                          <h4 className="font-medium text-gray-900 dark:text-white">Patient {visit.patientId}</h4>
                          <span className={`px-2 py-1 text-xs rounded-full ${getPointsColor(visit.points)}`}>
                            {visit.points / 2} pts
                          </span>
                          <span className={`px-2 py-1 text-xs rounded-full ${
                            visit.visitType === 'new-admit' ? 'bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200' :
                            visit.visitType === 'roc' ? 'bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-200' :
                            visit.visitType === 'recert' ? 'bg-pink-100 dark:bg-pink-900 text-pink-800 dark:text-pink-200' :
                            'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
                          }`}>
                            {visit.visitType === 'new-admit' ? 'New Admit' :
                             visit.visitType === 'roc' ? 'ROC' :
                             visit.visitType === 'recert' ? 'Recert' : 'Revisit'}
                          </span>
                        </div>
                        <div className="flex items-center space-x-1">
                          {!visit.assignedNurseId && (
                            <button
                              onClick={() => handleGetRecommendations(visit)}
                              className="p-2 text-gray-400 hover:text-green-600 transition-colors"
                              title="Get Recommendations"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => handleEditVisit(visit)}
                            className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                            title="Edit Visit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteVisit(visit.id)}
                            className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                            title="Delete Visit"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="text-sm text-gray-600 dark:text-gray-300 mb-2">
                        <div className="flex items-center space-x-4">
                          <div className="flex items-center space-x-1">
                            <Clock className="w-4 h-4" />
                            <span>{visit.visitTime}</span>
                          </div>
                          <div className="flex items-center space-x-1">
                            <MapPin className="w-4 h-4" />
                            <span>{visit.patientAddress}</span>
                          </div>
                        </div>
                      </div>
                      {assignedNurse && (
                        <div className="text-sm text-gray-600 dark:text-gray-300">
                          Assigned to: <span className="font-medium text-gray-900 dark:text-white">{assignedNurse.name}</span>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Map Section */}
        <div className="mt-8">
          <VisitsMap
            nurses={activeNurses}
            visits={visits}
            nurseRoutes={nurseRoutes}
            onToggleNurseRoute={handleToggleNurseRoute}
          />
        </div>

        {/* Nurse Route Toggles */}
        {Object.keys(nurseRoutes).length > 0 && (
          <div className="mt-4">
            <NurseRouteToggles
              nurses={activeNurses}
              nurseRoutes={nurseRoutes}
              onToggleNurseRoute={handleToggleNurseRoute}
            />
          </div>
        )}
      </div>

      {/* Modals */}
      <VisitForm
        isOpen={showVisitForm}
        onClose={() => setShowVisitForm(false)}
        onSubmit={handleCreateVisit}
      />
      
      <NurseForm
        isOpen={showNurseForm}
        onClose={() => setShowNurseForm(false)}
        onSubmit={handleCreateNurse}
      />

      <NurseEditForm
        isOpen={showNurseEditForm}
        onClose={() => {
          setShowNurseEditForm(false)
          setSelectedNurse(null)
        }}
        onSubmit={handleUpdateNurse}
        nurse={selectedNurse}
      />

      <VisitEditForm
        isOpen={showVisitEditForm}
        onClose={() => {
          setShowVisitEditForm(false)
          setSelectedVisit(null)
        }}
        onSubmit={handleUpdateVisit}
        visit={selectedVisit}
      />

      <NurseRecommendations
        isOpen={showRecommendations}
        onClose={() => {
          setShowRecommendations(false)
          setSelectedVisitForRecommendations(null)
        }}
        visit={selectedVisitForRecommendations}
        onAssignNurse={handleAssignNurse}
      />

      <RouteOptimization
        isOpen={showRouteOptimization}
        onClose={() => {
          setShowRouteOptimization(false)
          setSelectedNurseForRoute(null)
        }}
        nurse={selectedNurseForRoute}
        date={currentDate}
      />

      <BulkAssignmentResults
        isOpen={showBulkAssignmentResults}
        onClose={() => {
          setShowBulkAssignmentResults(false)
          setBulkAssignmentResults(null)
        }}
        results={bulkAssignmentResults}
      />

      <WeeklySchedule
        isOpen={showWeeklySchedule}
        onClose={() => setShowWeeklySchedule(false)}
        currentDate={currentDate}
      />
    </div>
  )
}
