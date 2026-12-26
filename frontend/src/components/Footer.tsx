import {useDayNavigate} from '../hooks/useDayNavigate.ts';
import TodayButton from './TodayButton.tsx';
import {ChevronLeft, ChevronRight} from 'lucide-react';
import Button from './buttons/Button.tsx';

export default function Footer({
    showDayUi,
    showTodayButton,
}: {
    showDayUi: boolean;
    showTodayButton: boolean;
}) {
    const {prevDay, nextDay} = useDayNavigate();

    if (!showDayUi && !showTodayButton) return null;

    return (
        <footer
            className={
                'fixed bottom-0 justify-center flex w-full my-4 mx-auto px-4 z-10 inset-x-0 max-w-xl'
            }
        >
            <div
                className={
                    'bg-background-surface flex items-center justify-center rounded-full w-fit'
                }
            >
                <div
                    className={`shrink-0 transition-[width] duration-150 ease-out motion-reduce:transition-none ${showDayUi ? 'w-13' : 'w-0'}`}
                    inert={!showDayUi}
                    aria-hidden={!showDayUi}
                >
                    <Button
                        onClick={prevDay}
                        icon={ChevronLeft}
                        label="Jour précédent"
                        iconOnly
                        size={'lg'}
                        className={`transition-[translate,opacity] duration-150 ease-out motion-reduce:transition-none ${showDayUi ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'}`}
                    />
                </div>
                <div className="relative z-10 rounded-full bg-background-surface">
                    <TodayButton />
                </div>
                <div
                    className={`shrink-0 transition-[width] duration-150 ease-out motion-reduce:transition-none ${showDayUi ? 'w-13' : 'w-0'}`}
                    inert={!showDayUi}
                    aria-hidden={!showDayUi}
                >
                    <Button
                        onClick={nextDay}
                        icon={ChevronRight}
                        label="Jour suivant"
                        iconOnly
                        size={'lg'}
                        className={`transition-[translate,opacity] duration-150 ease-out motion-reduce:transition-none ${showDayUi ? 'translate-x-0 opacity-100' : '-translate-x-full opacity-0'}`}
                    />
                </div>
            </div>
        </footer>
    );
}
