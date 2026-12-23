import Button from "../components/buttons/Button.tsx";
import {Link} from "react-router-dom";

export default function NotFound() {

    return (
        <>
            <h1 className={'text-2xl mb-6'}>Il semblerait que cette page ait été déchirée...</h1>
            <Button asChild size="lg" variant="quiet" label={'Retourne à la page du jour'}>
                <Link to="/"/>
            </Button>
        </>
    )
}