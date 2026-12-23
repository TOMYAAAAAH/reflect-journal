import Button from "./buttons/Button.tsx";
import {Link} from "react-router-dom";

export default function AnswerConnect() {


    return (
        <div className={'flex flex-col gap-2 mt-6'}>
            <p>Vous devez vous connecter pour répondre aux questions</p>
            <Button asChild size="lg" variant="primary" label={'Se connecter'}><Link to="/login"/></Button>
            <Button asChild size="lg" variant="quiet" label={'Créer un compte'}><Link to="/register"/></Button>
        </div>
    )
}