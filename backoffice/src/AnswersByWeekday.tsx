import AnswersStatsPage from './AnswersStatsPage';
import {getAnswersByWeekday} from './services/stats';

export default function AnswersByWeekday({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    return (
        <AnswersStatsPage
            onSessionExpired={onSessionExpired}
            title="Réponses par jour de la semaine"
            description="Les dates et heures sont en UTC et les deux bornes sont incluses."
            initialGroup="day"
            loadStats={getAnswersByWeekday}
            axisLabel="Jour de la semaine (UTC)"
        />
    );
}
