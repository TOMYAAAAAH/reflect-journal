import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {BarChart} from '@mui/x-charts/BarChart';
import {ChartsReferenceLine} from '@mui/x-charts/ChartsReferenceLine';
import {SessionExpiredError} from './services/stats';
import type {AnswerCount, DateRange} from './services/stats';

const DAY_MS = 24 * 60 * 60 * 1000;
const SAME_DAY_COLOR = '#e4175f';
const OTHER_DAY_COLOR = '#e3870f';
const AVERAGE_COLOR = '#27bbf1';
const numberFormatter = new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: 1,
});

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

export type ChartStats = {days: AnswerCount[]; average?: number | null};

export default function AnswersStatsPage<Group extends string>({
    onSessionExpired,
    title,
    description,
    initialGroup,
    groups,
    loadStats,
    axisLabel,
    formatLabel,
}: {
    onSessionExpired: () => void;
    title: string;
    description: string;
    initialGroup: Group;
    groups: readonly (readonly [Group, string])[];
    loadStats: (
        filter: DateRange & {group: Group},
        signal: AbortSignal,
    ) => Promise<ChartStats>;
    axisLabel: string;
    formatLabel?: (label: string, group: Group) => string;
}) {
    const [stats, setStats] = useState<ChartStats | null>(null);
    const days = stats?.days ?? null;
    const [error, setError] = useState('');
    const [initialRange] = useState(() => lastDays(30));
    const [filter, setFilter] = useState<(DateRange & {group: Group}) | null>(
        null,
    );
    const [start, setStart] = useState(initialRange.start);
    const [end, setEnd] = useState(initialRange.end);
    const [group, setGroup] = useState<Group>(initialGroup);
    const [rangeError, setRangeError] = useState('');

    useEffect(() => {
        if (!filter) return;
        const controller = new AbortController();
        setStats(null);
        setError('');
        loadStats(filter, controller.signal)
            .then((result) => {
                if (!controller.signal.aborted) setStats(result);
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
    }, [onSessionExpired, filter, loadStats]);

    function applyRange(next: DateRange) {
        setStart(next.start);
        setEnd(next.end);
        setRangeError('');
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!isValidDate(start) || !isValidDate(end) || start > end) {
            setRangeError(
                'Choisissez une période valide, avec une date de début avant la date de fin.',
            );
            return;
        }
        setRangeError('');
        setFilter({start, end, group});
    }

    return (
        <main className="mx-auto my-12 max-w-5xl px-6">
            <h1 className="my-5 text-3xl font-bold">{title}</h1>
            <p>{description}</p>
            <form
                className="my-5 rounded-lg border border-zinc-300 bg-zinc-50 p-5"
                onSubmit={handleSubmit}
            >
                <div className="flex flex-col gap-6 lg:flex-row">
                    <fieldset className="min-w-0 flex-1">
                        <legend className="mb-3 text-lg font-semibold">
                            Période
                        </legend>
                        <div className="flex flex-wrap gap-3">
                            <div className="flex min-w-0 flex-col gap-1">
                                <label htmlFor="stats-start">
                                    Date de début
                                </label>
                                <input
                                    className="max-w-full border border-zinc-500 bg-white p-3"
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
                                    onChange={(event) =>
                                        setStart(event.target.value)
                                    }
                                />
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                                <label htmlFor="stats-end">Date de fin</label>
                                <input
                                    className="max-w-full border border-zinc-500 bg-white p-3"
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
                                    onChange={(event) =>
                                        setEnd(event.target.value)
                                    }
                                />
                            </div>
                        </div>
                        <div
                            className="mt-3 flex flex-wrap gap-2"
                            role="group"
                            aria-label="Périodes prédéfinies"
                        >
                            {(
                                [
                                    [7, 'Semaine (7 jours)'],
                                    [30, 'Mois (30 jours)'],
                                    [365, 'Année (365 jours)'],
                                ] as const
                            ).map(([count, label]) => (
                                <button
                                    key={count}
                                    className="cursor-pointer border border-zinc-500 bg-white p-3"
                                    type="button"
                                    onClick={() => applyRange(lastDays(count))}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>
                        {rangeError && (
                            <p
                                id="range-error"
                                role="alert"
                                className="mt-3 text-red-800"
                            >
                                {rangeError}
                            </p>
                        )}
                    </fieldset>
                    <fieldset className="min-w-0 lg:w-48">
                        <legend className="mb-3 text-lg font-semibold">
                            Regroupement
                        </legend>
                        <div className="flex flex-col gap-3">
                            {groups.map(([value, label]) => (
                                <label
                                    key={value}
                                    className="flex items-center gap-2"
                                >
                                    <input
                                        type="radio"
                                        name="stats-group"
                                        value={value}
                                        checked={group === value}
                                        onChange={() => setGroup(value)}
                                    />
                                    {label}
                                </label>
                            ))}
                        </div>
                    </fieldset>
                </div>
                <button
                    className="mt-5 w-full cursor-pointer border border-zinc-500 bg-white p-3"
                    type="submit"
                >
                    Valider
                </button>
            </form>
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
            {filter && !days && !error && <p role="status">Chargement…</p>}
            {days && (
                <>
                    {days.every((day) => day.total === 0) && (
                        <p>Aucune réponse pendant cette période.</p>
                    )}
                    <ul
                        className="my-3 flex flex-wrap gap-x-4 gap-y-2 text-sm"
                        aria-label="Légende du graphique"
                    >
                        <li className="flex items-center gap-2">
                            <span
                                aria-hidden="true"
                                className="h-3 w-3"
                                style={{backgroundColor: SAME_DAY_COLOR}}
                            />
                            Le jour de la question
                        </li>
                        <li className="flex items-center gap-2">
                            <span
                                aria-hidden="true"
                                className="h-3 w-3"
                                style={{backgroundColor: OTHER_DAY_COLOR}}
                            />
                            Un autre jour
                        </li>
                        {stats?.average !== undefined && (
                            <li className="flex items-center gap-2">
                                <svg aria-hidden="true" width="24" height="8">
                                    <line
                                        x1="0"
                                        x2="24"
                                        y1="4"
                                        y2="4"
                                        stroke={AVERAGE_COLOR}
                                        strokeWidth="3"
                                    />
                                </svg>
                                Moyenne :{' '}
                                {stats?.average == null
                                    ? '—'
                                    : numberFormatter.format(stats.average)}
                            </li>
                        )}
                    </ul>
                    <BarChart
                        hideLegend
                        borderRadius={2}
                        xAxis={[
                            {
                                data: days.map((day) => day.date),
                                scaleType: 'band',
                                label: axisLabel,
                                valueFormatter: (date: string) =>
                                    filter && formatLabel
                                        ? formatLabel(date, filter.group)
                                        : date,
                            },
                        ]}
                        yAxis={[
                            {
                                label: 'Nombre de réponses',
                                min: 0,
                                max: days.every((day) => day.total === 0)
                                    ? 1
                                    : undefined,
                                tickMinStep: 1,
                            },
                        ]}
                        series={[
                            {
                                data: days.map((day) => day.sameDay),
                                label: 'Le jour de la question',
                                stack: 'answers',
                                color: SAME_DAY_COLOR,
                            },
                            {
                                data: days.map(
                                    (day) => day.total - day.sameDay,
                                ),
                                label: 'Un autre jour',
                                stack: 'answers',
                                color: OTHER_DAY_COLOR,
                            },
                        ]}
                        height={350}
                    >
                        {stats?.average != null && (
                            <ChartsReferenceLine
                                y={stats.average}
                                lineStyle={{
                                    stroke: AVERAGE_COLOR,
                                    strokeWidth: 2,
                                    pointerEvents: 'none',
                                }}
                            />
                        )}
                    </BarChart>
                </>
            )}
        </main>
    );
}
