import type { Room } from '@shared/api/types'

export const activeSchedules = (room: Room) => room.schedules.filter((schedule) => schedule.isActive)

/** The search and floor filters above a list of rooms. */
export const matchesRoom = (room: Room, { search = '', floor }: { search?: string; floor?: string }) =>
  room.name.toLowerCase().includes(search.trim().toLowerCase()) && (!floor || String(room.floor) === floor)
