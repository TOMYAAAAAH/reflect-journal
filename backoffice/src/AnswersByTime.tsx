import AnswersStatsPage from './AnswersStatsPage';
import {getAnswersByTime} from './services/stats';
import type {TimeGrouping, TimeStatsFilter} from './services/stats';

const groups = [
    ['5', '5 min'],
    ['10', '10 min'],
    ['15', '15 min'],
    ['30', '30 min'],
    ['60', '1 h'],
] as const;

async function loadStats(filter: TimeStatsFilter, signal: AbortSignal) {
    const buckets = await getAnswersByTime(filter, signal);
    return {
        days: buckets.map(({time, total, sameDay}) => ({
            date: time,
            total,
            sameDay,
        })),
    };
}

export default function AnswersByTime({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    return (
        <AnswersStatsPage<TimeGrouping>
            onSessionExpired={onSessionExpired}
            title="Réponses au cours de la journée"
            description="Les dates et heures sont en UTC et les deux bornes sont incluses."
            initialGroup="60"
            groups={groups}
            loadStats={loadStats}
            axisLabel="Heure (UTC)"
        />
    );
}
