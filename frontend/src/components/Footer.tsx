import {useDayNavigate} from "../hooks/useDayNavigate.ts";
import TodayButton from "./TodayButton.tsx";
import {ChevronLeft, ChevronRight} from "lucide-react";

export default function Footer({showDayUi, showTodayButton}: { showDayUi: boolean, showTodayButton: boolean }) {


    const {prevDay, nextDay} = useDayNavigate();

    return (
        <footer
            className={"bg-amber-100/10 fixed bottom-0 max-w-xl w-full my-4 justify-center flex z-10"}>
            <div className={'flex items-center justify-center rounded-full w-fit'}>

                {showDayUi ?
                    <>
                        <button onClick={prevDay} className={'j-btn h-full px-4'}>
                            <ChevronLeft aria-hidden="true" />
                        </button>

                        <TodayButton/>

                        <button onClick={nextDay} className={'j-btn h-full px-4'}>
                            <ChevronRight aria-hidden="true" />
                        </button>
                    </>

                    : showTodayButton &&
                    <TodayButton/>
                }
            </div>
        </footer>

    )
}