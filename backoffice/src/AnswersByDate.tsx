import AnswersStatsPage from './AnswersStatsPage';
import {getAnswersByDate, groupAnswersByDate} from './services/stats';
import type {Grouping} from './services/stats';

const groups = [
    ['day', 'Par jour'],
    ['week', 'Par semaine'],
    ['month', 'Par mois'],
    ['year', 'Par année'],
] as const;

function formatLabel(date: string, group: Grouping) {
    return group === 'year'
        ? date.slice(0, 4)
        : group === 'month'
          ? date.slice(0, 7)
          : date;
}

export default function AnswersByDate({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    return (
        <AnswersStatsPage<Grouping>
            onSessionExpired={onSessionExpired}
            title="Nombre de réponses par date"
            description="Les dates et heures sont en UTC et les deux bornes sont incluses. Les premières et dernières périodes peuvent être incomplètes."
            initialGroup="day"
            groups={groups}
            loadStats={getAnswersByDate}
            groupStats={groupAnswersByDate}
            axisLabel="Date"
            formatLabel={formatLabel}
        />
    );
}
