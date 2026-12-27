import {cloneElement} from 'react';
import type {ButtonHTMLAttributes, ReactElement, ReactNode} from 'react';
import type {LucideIcon} from 'lucide-react';

type CommonProps = {
    label: string;
    icon?: LucideIcon;
    size?: 'sm' | 'md' | 'lg';
    variant?:
        | 'transparent'
        | 'outline'
        | 'quiet'
        | 'activeQuiet'
        | 'dangerQuiet'
        | 'primary';
    iconOnly?: boolean;
    className?: string;
};

type ButtonProps = CommonProps &
    (
        | ({asChild?: false; children?: never} & Omit<
              ButtonHTMLAttributes<HTMLButtonElement>,
              'children' | 'className'
          >)
        | {
              asChild: true;
              children: ReactElement<{
                  className?: string;
                  children?: ReactNode;
              }>;
          }
    );

const sizes = {
    sm: {
        padding: 'px-3 py-1.5',
        iconPadding: 'p-2',
        text: 'text-sm',
        icon: 'size-4',
    },
    md: {
        padding: 'px-4 py-2',
        iconPadding: 'p-2.5',
        text: 'text-base',
        icon: 'size-5',
    },
    lg: {
        padding: 'px-6 py-3',
        iconPadding: 'p-3.5',
        text: 'text-lg',
        icon: 'size-6',
    },
};

const variants = {
    transparent: 'bg-transparent',
    outline: 'border border-current',
    quiet: 'bg-background-surface',
    dangerQuiet: 'bg-red-500/20 text-red-600',
    primary: 'bg-primary-3',
    activeQuiet: 'bg-primary-5/20 text-primary-6',
};

export default function Button({
    label,
    icon: Icon,
    size = 'md',
    variant = 'transparent',
    iconOnly = false,
    className = '',
    asChild,
    children,
    ...props
}: ButtonProps) {
    const classes = `inline-flex items-center gap-2 rounded-full justify-center cursor-pointer transition-all duration-100 focus:opacity-50 ${sizes[size].text} ${iconOnly ? sizes[size].iconPadding : sizes[size].padding} ${variants[variant]} ${className}`;
    const content = (
        <>
            {Icon && (
                <Icon
                    aria-hidden="true"
                    className={`${sizes[size].icon} text-current`}
                />
            )}
            <span className={iconOnly ? 'sr-only' : undefined}>{label}</span>
        </>
    );

    if (asChild) {
        return cloneElement(
            children,
            {
                className: `${classes} ${children.props.className ?? ''}`,
            },
            content,
        );
    }

    const type = 'type' in props ? props.type : undefined;
    return (
        <button {...props} type={type ?? 'button'} className={classes}>
            {content}
        </button>
    );
}
