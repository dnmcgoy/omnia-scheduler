import { format } from 'date-fns'

// Las Vegas timezone (Pacific Time)
export const LAS_VEGAS_TIMEZONE = 'America/Los_Angeles'

/**
 * Get the current date in Las Vegas time as a string (YYYY-MM-DD)
 * @returns Current date in Las Vegas timezone
 */
export function getCurrentLasVegasDate(): string {
  const now = new Date()
  // Use browser's built-in timezone conversion
  const lasVegasTimeString = now.toLocaleString('en-US', { 
    timeZone: LAS_VEGAS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  })
  
  // Parse the date string (MM/DD/YYYY format)
  const [month, day, year] = lasVegasTimeString.split('/')
  return `${year}-${month}-${day}`
}

/**
 * Format a date for display in Las Vegas time
 * @param date - Date to format
 * @param formatString - Date format string
 * @returns Formatted date string in Las Vegas time
 */
export function formatInLasVegasTime(date: Date, formatString: string): string {
  // Use browser's built-in timezone conversion
  const lasVegasTimeString = date.toLocaleString('en-US', { 
    timeZone: LAS_VEGAS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  })
  
  // Create a new date object from the Las Vegas time string
  const lasVegasDate = new Date(lasVegasTimeString)
  return format(lasVegasDate, formatString)
}

/**
 * Get the current date as a Date object in Las Vegas time
 * @returns Date object representing the current date in Las Vegas time
 */
export function getCurrentLasVegasDateObject(): Date {
  const now = new Date()
  const lasVegasDateString = getCurrentLasVegasDate()
  return new Date(`${lasVegasDateString}T00:00:00`)
}
