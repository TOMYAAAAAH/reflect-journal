import {useDayNavigate} from "../hooks/useDayNavigate.ts";
import TodayButton from "./TodayButton.tsx";
import {ChevronLeft, ChevronRight} from "lucide-react";
import Button from "./buttons/Button.tsx";

export default function Footer({showDayUi, showTodayButton}: { showDayUi: boolean, showTodayButton: boolean }) {


    const {prevDay, nextDay} = useDayNavigate();

    return (
        <footer
            className={"fixed bottom-0 justify-center flex w-full my-4 mx-auto px-4 z-10 inset-x-0 max-w-xl"}>
            <div className={'bg-background-surface flex items-center justify-center rounded-full w-fit'}>

                {showDayUi ?
                    <>
                        <Button onClick={prevDay} icon={ChevronLeft} label="Jour précédent" iconOnly size={"lg"}/>

                        <TodayButton/>

                        <Button onClick={nextDay} icon={ChevronRight} label="Jour suivant" iconOnly size={"lg"}/>
                    </>

                    : showTodayButton &&
                    <TodayButton/>
                }
            </div>
        </footer>

    )
}