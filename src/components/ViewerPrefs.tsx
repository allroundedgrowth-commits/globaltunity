'use client'

import { createContext, useContext } from 'react'

/** The signed-in user's chosen time zone and date format. Empty = use the browser's. */
export interface Prefs { timeZone?: string; locale?: string }
const Ctx = createContext<Prefs>({})

export const ViewerPrefsProvider = ({ value, children }: { value: Prefs; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>
export const useViewerPrefs = () => useContext(Ctx)
