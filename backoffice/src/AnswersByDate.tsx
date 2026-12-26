import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {BarChart} from '@mui/x-charts/BarChart';
import {getAnswersByDate, SessionExpiredError} from './services/stats';
import type {
    AnswerCount,
    DateRange,
    Grouping,
    StatsFilter,
} from './services/stats';

const DAY_MS = 24 * 60 * 60 * 1000;

function lastDays(count: number): DateRange {
    const today = Math.floor(Date.now() / DAY_MS) * DAY_MS;
    return {
        start: new Date(today - (count - 1) * DAY_MS)
            .toISOString()
            .slice(0, 10),
        end: new Date(today).toISOString().slice(0, 10),
    };
}

function isValidDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-'))
        return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
        !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value
    );
}

export default function AnswersByDate({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    const [days, setDays] = useState<AnswerCount[] | null>(null);
    const [error, setError] = useState('');
    const [filter, setFilter] = useState<StatsFilter>(() => ({
        ...lastDays(30),
        group: 'day',
    }));
    const [start, setStart] = useState(filter.start);
    const [end, setEnd] = useState(filter.end);
    const [group, setGroup] = useState<Grouping>(filter.group);
    const [rangeError, setRangeError] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        setDays(null);
        setError('');
        getAnswersByDate(filter, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setDays(result);
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                if (error instanceof SessionExpiredError) {
                    onSessionExpired();
                } else {
                    setError('Impossible de charger les statistiques.');
                }
            });
        return () => controller.abort();
    }, [onSessionExpired, filter]);

    function applyRange(next: DateRange) {
        setStart(next.start);
        setEnd(next.end);
        setRangeError('');
        setFilter({...next, group});
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!isValidDate(start) || !isValidDate(end) || start > end) {
            setRangeError(
                'Choisissez une période valide, avec une date de début avant la date de fin.',
            );
            return;
        }
        applyRange({start, end});
    }

    return (
        <main className="mx-auto my-12 max-w-5xl px-6">
            <h1 className="my-5 text-3xl font-bold">
                Nombre de réponses par date
            </h1>
            <p>
                Les dates sont en UTC et les deux bornes sont incluses. Les
                premières et dernières périodes peuvent être incomplètes.
            </p>
            <div
                className="my-5 flex flex-wrap gap-3"
                role="group"
                aria-label="Périodes prédéfinies"
            >
                <button
                    className="cursor-pointer border border-zinc-500 bg-zinc-100 p-3"
                    type="button"
                    onClick={() => applyRange(lastDays(7))}
                >
                    Semaine (7 jours)
                </button>
                <button
                    className="cursor-pointer border border-zinc-500 bg-zinc-100 p-3"
                    type="button"
                    onClick={() => applyRange(lastDays(30))}
                >
                    Mois (30 jours)
                </button>
                <button
                    className="cursor-pointer border border-zinc-500 bg-zinc-100 p-3"
                    type="button"
                    onClick={() => applyRange(lastDays(365))}
                >
                    Année (365 jours)
                </button>
            </div>
            <form
                className="my-5 flex flex-wrap items-end gap-3"
                onSubmit={handleSubmit}
            >
                <div className="flex flex-col gap-1">
                    <label htmlFor="stats-group">Regroupement</label>
                    <select
                        className="border border-zinc-500 bg-white p-3"
                        id="stats-group"
                        value={group}
                        onChange={(event) => {
                            const value = event.target.value;
                            if (
                                value === 'day' ||
                                value === 'week' ||
                                value === 'month' ||
                                value === 'year'
                            ) {
                                setGroup(value);
                            }
                        }}
                    >
                        <option value="day">Par jour</option>
                        <option value="week">Par semaine</option>
                        <option value="month">Par mois</option>
                        <option value="year">Par année</option>
                    </select>
                </div>
                <div className="flex flex-col gap-1">
                    <label htmlFor="stats-start">Date de début</label>
                    <input
                        className="border border-zinc-500 bg-white p-3"
                        id="stats-start"
                        type="date"
                        min="0001-01-01"
                        max="9999-12-31"
                        required
                        value={start}
                        aria-invalid={!!rangeError}
                        aria-describedby={
                            rangeError ? 'range-error' : undefined
                        }
                        onChange={(event) => setStart(event.target.value)}
                    />
                </div>
                <div className="flex flex-col gap-1">
                    <label htmlFor="stats-end">Date de fin</label>
                    <input
                        className="border border-zinc-500 bg-white p-3"
                        id="stats-end"
                        type="date"
                        min="0001-01-01"
                        max="9999-12-31"
                        required
                        value={end}
                        aria-invalid={!!rangeError}
                        aria-describedby={
                            rangeError ? 'range-error' : undefined
                        }
                        onChange={(event) => setEnd(event.target.value)}
                    />
                </div>
                <button
                    className="cursor-pointer border border-zinc-500 bg-zinc-100 p-3"
                    type="submit"
                >
                    Afficher
                </button>
            </form>
            {rangeError && (
                <p id="range-error" role="alert" className="text-red-800">
                    {rangeError}
                </p>
            )}
            {days && days.length > 365 && (
                <p>
                    Les longues périodes peuvent ralentir l’affichage du
                    graphique.
                </p>
            )}
            {error && (
                <p role="alert" className="text-red-800">
                    {error}
                </p>
            )}
            {!days && !error && <p role="status">Chargement…</p>}
            {days && (
                <>
                    {days.every((day) => day.total === 0) && (
                        <p>Aucune réponse pendant cette période.</p>
                    )}
                    <BarChart
                        xAxis={[
                            {
                                data: days.map((day) => day.date),
                                scaleType: 'band',
                                label:
                                    filter.group === 'week'
                                        ? 'Début de semaine (UTC)'
                                        : 'Période (UTC)',
                                valueFormatter: (date: string) =>
                                    filter.group === 'year'
                                        ? date.slice(0, 4)
                                        : filter.group === 'month'
                                          ? date.slice(0, 7)
                                          : date,
                            },
                        ]}
                        yAxis={[{label: 'Nombre de réponses', min: 0}]}
                        series={[
                            {
                                data: days.map((day) => day.sameDay),
                                label: 'Le jour de la question',
                                stack: 'answers',
                                color: '#1565c0',
                            },
                            {
                                data: days.map(
                                    (day) => day.total - day.sameDay,
                                ),
                                label: 'Un autre jour',
                                stack: 'answers',
                                color: '#ef6c00',
                            },
                        ]}
                        height={350}
                    />
                    <details>
                        <summary>Voir les données du graphique</summary>
                        <table>
                            <thead>
                                <tr>
                                    <th scope="col">Début de période (UTC)</th>
                                    <th scope="col">Total</th>
                                    <th scope="col">Le jour de la question</th>
                                </tr>
                            </thead>
                            <tbody>
                                {days.map((day) => (
                                    <tr key={day.date}>
                                        <td>{day.date}</td>
                                        <td>{day.total}</td>
                                        <td>{day.sameDay}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </details>
                </>
            )}
        </main>
    );
}
