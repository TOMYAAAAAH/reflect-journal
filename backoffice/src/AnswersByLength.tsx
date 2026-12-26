import {BarChart} from '@mui/x-charts/BarChart';
import {ChartsReferenceLine} from '@mui/x-charts/ChartsReferenceLine';
import AnswersStatsPage from './AnswersStatsPage';
import {getAnswersByLength} from './services/stats';
import type {AnswerCount, StatsPeriod} from './services/stats';

type LengthGrouping = '1' | '5' | '10' | '20' | '50';

const groups = [
    ['1', '1 caractère'],
    ['5', '5 caractères'],
    ['10', '10 caractères'],
    ['20', '20 caractères'],
    ['50', '50 caractères'],
] as const;
const formatter = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});

async function loadStats(filter: StatsPeriod, signal: AbortSignal) {
    const lengths = await getAnswersByLength(filter, signal);
    return {
        days: lengths.map(({length, total}) => ({
            date: String(length),
            total,
            sameDay: 0,
        })),
    };
}

function LengthChart({
    days,
    group,
}: {
    days: AnswerCount[];
    group: LengthGrouping;
}) {
    const size = Number(group);
    const total = days.reduce((sum, item) => sum + item.total, 0);
    if (!total) return null;

    const average =
        days.reduce((sum, item) => sum + Number(item.date) * item.total, 0) /
        total;
    const middle = [Math.floor((total - 1) / 2), Math.floor(total / 2)];
    let seen = 0;
    const medianValues: number[] = [];
    const counts = new Map<number, number>();
    for (const item of days) {
        const length = Number(item.date);
        while (
            medianValues.length < 2 &&
            middle[medianValues.length] < seen + item.total
        )
            medianValues.push(length);
        seen += item.total;
        const start =
            length === 0 ? 0 : Math.floor((length - 1) / size) * size + 1;
        counts.set(start, (counts.get(start) ?? 0) + item.total);
    }
    const median = (medianValues[0] + medianValues[1]) / 2;
    const hasZero = counts.has(0);
    const maxLength = Number(days[days.length - 1].date);
    const bucketCount = Math.ceil(maxLength / size);
    const starts = Array.from(
        {length: bucketCount},
        (_, index) => index * size + 1,
    );
    if (hasZero) starts.unshift(0);
    const formatBucket = (start: number) => {
        if (start === 0 || size === 1) return String(start);
        return `${start}–${start + size - 1}`;
    };

    return (
        <>
            <ul
                className="my-3 flex flex-wrap gap-4 text-sm"
                aria-label="Légende du graphique"
            >
                <li>
                    <span
                        className="inline-block h-3 w-3 bg-[#e4175f]"
                        aria-hidden="true"
                    />{' '}
                    Réponses
                </li>
                <li>
                    <span
                        className="inline-block h-3 w-1 bg-[#087ea4]"
                        aria-hidden="true"
                    />{' '}
                    Moyenne : {formatter.format(average)}
                </li>
                <li>
                    <span
                        className="inline-block h-3 border-l-2 border-dashed border-[#7138a8]"
                        aria-hidden="true"
                    />{' '}
                    Médiane : {formatter.format(median)}
                </li>
            </ul>
            <BarChart
                title="Distribution des réponses selon leur longueur"
                hideLegend
                xAxis={[
                    {
                        id: 'buckets',
                        data: starts,
                        scaleType: 'band',
                        categoryGapRatio: 0,
                        label: 'Longueur (caractères)',
                        valueFormatter: (start: number) => formatBucket(start),
                    },
                    {
                        id: 'length',
                        scaleType: 'linear',
                        position: 'none',
                        min: hasZero ? 0.5 - size : 0.5,
                        max: bucketCount * size + 0.5,
                        domainLimit: 'strict',
                    },
                ]}
                yAxis={[{label: 'Nombre de réponses', min: 0, tickMinStep: 1}]}
                series={[
                    {
                        xAxisId: 'buckets',
                        data: starts.map((start) => counts.get(start) ?? 0),
                        label: 'Réponses',
                        color: '#e4175f',
                    },
                ]}
                height={350}
            >
                <ChartsReferenceLine
                    axisId="length"
                    x={average}
                    lineStyle={{
                        stroke: '#087ea4',
                        strokeWidth: 2,
                        pointerEvents: 'none',
                    }}
                />
                <ChartsReferenceLine
                    axisId="length"
                    x={median}
                    lineStyle={{
                        stroke: '#7138a8',
                        strokeWidth: 2,
                        strokeDasharray: '5 3',
                        pointerEvents: 'none',
                    }}
                />
            </BarChart>
        </>
    );
}

function renderChart(days: AnswerCount[], group: LengthGrouping) {
    return <LengthChart days={days} group={group} />;
}

export default function AnswersByLength({
    onSessionExpired,
}: {
    onSessionExpired: () => void;
}) {
    return (
        <AnswersStatsPage<LengthGrouping>
            onSessionExpired={onSessionExpired}
            title="Longueur des réponses"
            description="Longueur enregistrée en unités UTF-16 (certains caractères, comme les émojis, peuvent compter pour plusieurs unités). Les dates sont en UTC et les deux bornes sont incluses."
            initialGroup="10"
            groups={groups}
            loadStats={loadStats}
            axisLabel="Longueur (caractères)"
            renderChart={renderChart}
        />
    );
}
