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
import { getCurrentLasVegasDateObject, formatInLasVegasTime } from '@/lib/timezone-client'

export default function Home() {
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

  useEffect(() => {
    fetchData()
    checkRollbackStatus()
  }, [currentDate])

  // Simple dark mode toggle
  const toggleDarkMode = () => {
    setDarkMode(!darkMode)
    if (darkMode) {
      document.documentElement.classList.remove('dark')
    } else {
      document.documentElement.classList.add('dark')
    }
  }

  const fetchData = async () => {
    try {
      // Use timezone-aware date for API calls
      const dateString = formatInLasVegasTime(currentDate, 'yyyy-MM-dd')
      
      const [nursesResponse, visitsResponse] = await Promise.all([
        fetch('/api/nurses'),
        fetch(`/api/visits?date=${dateString}`)
      ])
      
      if (nursesResponse.ok) {
        const nursesData = await nursesResponse.json()
        setNurses(nursesData)
      }
      
      if (visitsResponse.ok) {
        const visitsData = await visitsResponse.json()
        setVisits(visitsData)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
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
        }),
      })
      
      if (response.ok) {
        const results = await response.json()
        console.log('Bulk assignment results:', results) // Debug log
        
        // Ensure all required properties exist
        const safeResults = {
          message: results.message || 'Bulk assignment completed',
          assignments: results.assignments || [],
          errors: results.errors || [],
          totalVisits: results.totalVisits || 0,
          assignedCount: results.assignedCount || 0,
          errorCount: results.errorCount || 0,
        }
        
        setBulkAssignmentResults(safeResults)
        setShowBulkAssignmentResults(true)
        await fetchData() // Refresh data to show new assignments
      } else {
        const error = await response.json()
        console.error('Bulk assignment error:', error) // Debug log
        alert(`Error performing bulk assignment: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error performing bulk assignment:', error)
      alert('Error performing bulk assignment. Please check the console for details.')
    } finally {
      setIsBulkAssigning(false)
    }
  }

  const handleCreateSchedules = async () => {
    try {
      const response = await fetch('/api/schedules/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: formatInLasVegasTime(currentDate, 'yyyy-MM-dd'),
        }),
      })
      
      if (response.ok) {
        const result = await response.json()
        alert(`Successfully created schedules for ${result.schedules.length} nurses`)
        await fetchData() // Refresh data
      } else {
        const error = await response.json()
        alert(`Error creating schedules: ${error.error}`)
      }
    } catch (error) {
      console.error('Error creating schedules:', error)
      alert('Error creating schedules. Please check the console for details.')
    }
  }

  const handleSaveRollbackState = async () => {
    try {
      const response = await fetch('/api/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'save' }),
      })
      
      if (response.ok) {
        const result = await response.json()
        setRollbackStatus(result)
        alert(`Database state saved for rollback at ${new Date(result.timestamp).toLocaleString()}`)
      } else {
        const error = await response.json()
        alert(`Error saving rollback state: ${error.error}`)
      }
    } catch (error) {
      console.error('Error saving rollback state:', error)
      alert('Error saving rollback state. Please check the console for details.')
    }
  }

  const handleRestoreRollbackState = async () => {
    if (!confirm('This will restore the database to the previously saved state. All current changes will be lost. Continue?')) {
      return
    }
    
    setIsRollbacking(true)
    try {
      const response = await fetch('/api/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' }),
      })
      
      if (response.ok) {
        const result = await response.json()
        setRollbackStatus(result)
        alert(`Database rolled back successfully from ${new Date(result.restoredFrom).toLocaleString()}`)
        await fetchData() // Refresh data
      } else {
        const error = await response.json()
        alert(`Error restoring rollback state: ${error.error}`)
      }
    } catch (error) {
      console.error('Error restoring rollback state:', error)
      alert('Error restoring rollback state. Please check the console for details.')
    } finally {
      setIsRollbacking(false)
    }
  }

  const checkRollbackStatus = async () => {
    try {
      const response = await fetch('/api/rollback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'status' }),
      })
      
      if (response.ok) {
        const result = await response.json()
        setRollbackStatus(result)
      }
    } catch (error) {
      console.error('Error checking rollback status:', error)
    }
  }

  const handleShowRecommendations = async (visit: Visit) => {
    setSelectedVisitForRecommendations(visit)
    setShowRecommendations(true)
  }

  const handleShowRouteOptimization = async (nurse: Nurse) => {
    setSelectedNurseForRoute(nurse)
    setShowRouteOptimization(true)
  }

  const handleEditNurse = (nurse: Nurse) => {
    setSelectedNurse(nurse)
    setShowNurseEditForm(true)
  }

  const handleEditVisit = (visit: Visit) => {
    setSelectedVisit(visit)
    setShowVisitEditForm(true)
  }

  const handleRouteToggle = (nurseId: string, routeData: any) => {
    if (routeData) {
      setNurseRoutes(prev => ({
        ...prev,
        [nurseId]: routeData
      }))
    } else {
      setNurseRoutes(prev => {
        const newRoutes = { ...prev }
        delete newRoutes[nurseId]
        return newRoutes
      })
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled': return 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
      case 'in-progress': return 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200'
      case 'completed': return 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
      case 'cancelled': return 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200'
      default: return 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200'
    }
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
                onClick={toggleDarkMode}
                className="inline-flex items-center px-3 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
              >
                {darkMode ? <Sun className="w-4 h-4 mr-2" /> : <Moon className="w-4 h-4 mr-2" />}
                {darkMode ? 'Light' : 'Dark'}
              </button>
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
      <div className="bg-white dark:bg-gray-800 shadow-sm border-b border-gray-200 dark:border-gray-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between py-4">
            <button
              onClick={() => setCurrentDate(subDays(currentDate, 1))}
              className="p-2 rounded-md hover:bg-gray-100"
            >
              ← Previous Day
            </button>
            <div className="flex items-center space-x-4">
              <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400" />
              <span className="text-lg font-medium text-gray-900 dark:text-white">
                {formatInLasVegasTime(currentDate, 'EEEE, MMMM d, yyyy')}
              </span>
            </div>
            <button
              onClick={() => setCurrentDate(addDays(currentDate, 1))}
              className="p-2 rounded-md hover:bg-gray-100"
            >
              Next Day →
            </button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 md:grid-cols-6 gap-6 mb-8">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <Users className="w-8 h-8 text-blue-600 dark:text-blue-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Nurses</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{nurses.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <UserCheck className="w-8 h-8 text-green-600 dark:text-green-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Active Nurses</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{activeNurses.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <MapPin className="w-8 h-8 text-purple-600 dark:text-purple-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Visits</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{visits.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <UserCheck className="w-8 h-8 text-green-600 dark:text-green-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Assigned</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{visits.length - unassignedVisits.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <Clock className="w-8 h-8 text-orange-600 dark:text-orange-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Unassigned</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{unassignedVisits.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <div className="flex items-center">
              <Star className="w-8 h-8 text-yellow-600 dark:text-yellow-400" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600 dark:text-gray-400">Total Points</p>
                <p className="text-2xl font-bold text-gray-900 dark:text-white">{(visits.reduce((total, visit) => total + visit.points, 0) / 2).toFixed(1)}</p>
              </div>
            </div>
          </div>

        </div>

        {/* Nurse Route Toggles */}
        <NurseRouteToggles 
          nurses={nurses}
          visits={visits}
          date={formatInLasVegasTime(currentDate, 'MMM d, yyyy')}
          onRouteToggle={handleRouteToggle}
        />

        {/* Visits Map */}
        <div className="mb-8">
          <VisitsMap 
            visits={visits} 
            nurses={nurses}
            date={formatInLasVegasTime(currentDate, 'MMM d, yyyy')} 
            nurseRoutes={nurseRoutes}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Nurses List */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-medium text-gray-900 dark:text-white">Nurses</h2>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {nurses.map((nurse) => (
                <div key={nurse.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">{nurse.name}</h3>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          nurse.isActive ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200' : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200'
                        }`}>
                          {nurse.isActive ? 'Active' : 'Inactive'}
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          nurse.isFullTime ? 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200' : 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200'
                        }`}>
                          {nurse.isFullTime ? 'Full Time' : 'Part Time'}
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{nurse.email}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{nurse.phone}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{nurse.homeAddress}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {(visits.filter(v => v.assignedNurseId === nurse.id).reduce((total, visit) => total + visit.points, 0) / 2).toFixed(1)} points today
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      <button
                        onClick={() => handleShowRouteOptimization(nurse)}
                        className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                        title="View Route"
                      >
                        <Route className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEditNurse(nurse)}
                        className="p-2 text-gray-400 hover:text-blue-600 transition-colors"
                        title="Edit Nurse"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteNurse(nurse.id)}
                        className="p-2 text-gray-400 hover:text-red-600 transition-colors"
                        title="Delete Nurse"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Visits List */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-medium text-gray-900 dark:text-white">Visits</h2>
            </div>
            <div className="divide-y divide-gray-200 dark:divide-gray-700">
              {visits.map((visit) => (
                <div key={visit.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3">
                        <h3 className="text-sm font-medium text-gray-900 dark:text-white">{visit.patientName}</h3>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(visit.status)}`}>
                          {visit.status}
                        </span>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getPointsColor(visit.points)}`}>
                          {(visit.points / 2).toFixed(1)} pts
                        </span>
                      </div>
                      <p className="text-sm text-gray-500 dark:text-gray-400">{visit.patientAddress}</p>
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {format(new Date(visit.visitDate), 'MMM d, yyyy')} at {visit.visitTime}
                      </p>
                      {visit.assignedNurseId && (
                        <p className="text-sm text-green-600 dark:text-green-400">
                          Assigned to: {nurses.find(n => n.id === visit.assignedNurseId)?.name}
                        </p>
                      )}
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {(visit.points / 2).toFixed(1)} points
                      </p>
                    </div>
                    <div className="flex space-x-2">
                      {!visit.assignedNurseId && (
                        <button
                          onClick={() => handleShowRecommendations(visit)}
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
                </div>
              ))}
            </div>
          </div>
        </div>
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
    </div>
  )
}
