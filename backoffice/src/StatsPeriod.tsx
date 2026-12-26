import {createContext, useContext, useState} from 'react';
import type {ReactNode} from 'react';
import type {DateRange, StatsPeriod} from './services/stats';

const DAY_MS = 24 * 60 * 60 * 1000;

export function lastDays(count: number): DateRange {
    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    return {
        start: new Date(today - (count - 1) * DAY_MS)
            .toISOString()
            .slice(0, 10),
        end: new Date(today).toISOString().slice(0, 10),
    };
}

function usePeriodState() {
    const [initialRange] = useState(() => lastDays(30));
    const [draft, setDraft] = useState(initialRange);
    const [period, setPeriod] = useState<StatsPeriod | null>({all: 'true'});
    return {draft, setDraft, period, setPeriod};
}

const PeriodContext = createContext<ReturnType<typeof usePeriodState> | null>(
    null,
);

export function StatsPeriodProvider({children}: {children: ReactNode}) {
    const value = usePeriodState();
    return (
        <PeriodContext.Provider value={value}>
            {children}
        </PeriodContext.Provider>
    );
}

export function useStatsPeriod() {
    const value = useContext(PeriodContext);
    if (!value) throw new Error('StatsPeriodProvider is missing');
    return value;
}
