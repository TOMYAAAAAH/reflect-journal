import {Children, isValidElement, type ReactNode} from 'react';
import {afterEach, describe, expect, it} from 'vitest';
import Dev from '../src/routes/Dev';
import {dismissToast, getToast} from '../src/services/toast';

function findButton(node: ReactNode, label: string): (() => void) | undefined {
    for (const child of Children.toArray(node)) {
        if (!isValidElement<{label?: string; onClick?: () => void; children?: ReactNode}>(child)) continue;
        if (child.props.label === label) return child.props.onClick;
        const found = findButton(child.props.children, label);
        if (found) return found;
    }
}

describe('dev toast buttons', () => {
    afterEach(() => dismissToast());

    it.each(['danger', 'warning', 'info'])('shows a %s toast', severity => {
        const click = findButton(Dev(), `Toast ${severity}`);
        expect(click).toBeDefined();
        click!();
        expect(getToast()).toMatchObject({title: `Toast ${severity}`, severity});
    });
});
