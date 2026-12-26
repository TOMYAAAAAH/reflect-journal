import {useEffect, useState} from 'react';
import {BarChart} from '@mui/x-charts/BarChart';
import {getAnswersByDate, SessionExpiredError} from './services/stats';
import type {DailyAnswerCount} from './services/stats';

export default function AnswersByDate({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    const [days, setDays] = useState<DailyAnswerCount[] | null>(null);
    const [error, setError] = useState('');

    useEffect(() => {
        const controller = new AbortController();
        getAnswersByDate(controller.signal)
            .then(setDays)
            .catch((error: unknown) => {
                if (controller.signal.aborted) return;
                if (error instanceof SessionExpiredError) {
                    onSessionExpired();
                } else {
                    setError('Impossible de charger les statistiques.');
                }
            });
        return () => controller.abort();
    }, [onSessionExpired]);

    return (
        <main className="mx-auto my-12 max-w-5xl px-6">
            <h1 className="my-5 text-3xl font-bold">
                Nombre de réponses par date
            </h1>
            <p>30 derniers jours, aujourd’hui inclus (UTC).</p>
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
                                label: 'Date (UTC)',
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
                                    <th scope="col">Date (UTC)</th>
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
