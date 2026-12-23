import {useDayNavigate} from "../hooks/useDayNavigate.ts";
import TodayButton from "./TodayButton.tsx";
import {ChevronLeft, ChevronRight} from "lucide-react";
import Button from "./buttons/Button.tsx";

export default function Footer({showDayUi, showTodayButton}: { showDayUi: boolean, showTodayButton: boolean }) {


    const {prevDay, nextDay} = useDayNavigate();

    return (
        <footer
            className={"bg-primary-1 fixed bottom-0 justify-center flex w-full my-4 mx-auto px-4 z-10 inset-x-0 max-w-xl"}>
            <div className={'flex items-center justify-center rounded-full w-fit'}>

                {showDayUi ?
                    <>
                        <Button onClick={prevDay} icon={ChevronLeft} label="Jour précédent" iconOnly variant="quiet" className="h-full"/>

                        <TodayButton/>

                        <Button onClick={nextDay} icon={ChevronRight} label="Jour suivant" iconOnly variant="quiet" className="h-full"/>
                    </>

                    : showTodayButton &&
                    <TodayButton/>
                }
            </div>
        </footer>

    )
}