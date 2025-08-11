import { format, parseISO, startOfDay, endOfDay } from 'date-fns'
import { fromZonedTime, toZonedTime } from 'date-fns-tz'

// Las Vegas timezone (Pacific Time)
export const LAS_VEGAS_TIMEZONE = 'America/Los_Angeles'

/**
 * Convert a local date (in Las Vegas time) to UTC start and end of day
 * @param localDate - Date in Las Vegas timezone (e.g., "2025-08-10")
 * @returns Object with UTC start and end of day
 */
export function getUTCDayRange(localDate: string | Date): {
  startOfDayUTC: Date
  endOfDayUTC: Date
  localDate: Date
} {
  // Parse the local date and set it to start of day in Las Vegas time
  const localDateObj = typeof localDate === 'string' ? new Date(localDate) : localDate
  const localStartOfDay = startOfDay(localDateObj)
  
  // Convert start of day to UTC
  const startOfDayUTC = fromZonedTime(localStartOfDay, LAS_VEGAS_TIMEZONE)
  
  // For end of day, we need to get the start of the day after the next day in UTC
  // because Las Vegas timezone conversion can push the end time into the next UTC day
  const dayAfterNext = new Date(localDateObj)
  dayAfterNext.setDate(dayAfterNext.getDate() + 2)
  const endOfDayUTC = fromZonedTime(startOfDay(dayAfterNext), LAS_VEGAS_TIMEZONE)
  
  return {
    startOfDayUTC,
    endOfDayUTC,
    localDate: localStartOfDay
  }
}

/**
 * Convert UTC date to Las Vegas local time
 * @param utcDate - UTC date
 * @returns Date in Las Vegas timezone
 */
export function utcToLasVegasTime(utcDate: Date): Date {
  return toZonedTime(utcDate, LAS_VEGAS_TIMEZONE)
}

/**
 * Convert Las Vegas local time to UTC
 * @param localDate - Date in Las Vegas timezone
 * @returns UTC date
 */
export function lasVegasTimeToUTC(localDate: Date): Date {
  return fromZonedTime(localDate, LAS_VEGAS_TIMEZONE)
}

/**
 * Format a UTC date for display in Las Vegas time
 * @param utcDate - UTC date
 * @param formatString - Date format string
 * @returns Formatted date string in Las Vegas time
 */
export function formatInLasVegasTime(utcDate: Date, formatString: string): string {
  const localDate = utcToLasVegasTime(utcDate)
  return format(localDate, formatString)
}

/**
 * Get the current date in Las Vegas time as a string (YYYY-MM-DD)
 * @returns Current date in Las Vegas timezone
 */
export function getCurrentLasVegasDate(): string {
  const now = new Date()
  const lasVegasTime = utcToLasVegasTime(now)
  return format(lasVegasTime, 'yyyy-MM-dd')
}

/**
 * Parse a local time string and convert to UTC
 * @param localTime - Time string in HH:mm format (Las Vegas time)
 * @param localDate - Date string in YYYY-MM-DD format (Las Vegas time)
 * @returns UTC date with the specified time
 */
export function parseLocalTimeToUTC(localTime: string, localDate: string): Date {
  const localDateTime = `${localDate}T${localTime}:00`
  const localDateObj = parseISO(localDateTime)
  return lasVegasTimeToUTC(localDateObj)
}
