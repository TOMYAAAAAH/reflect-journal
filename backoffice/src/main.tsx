import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {StyledEngineProvider} from '@mui/material/styles';

createRoot(document.getElementById('root')!).render(
    <StrictMode>
        <StyledEngineProvider enableCssLayer>
            <App />
        </StyledEngineProvider>
    </StrictMode>,
);
