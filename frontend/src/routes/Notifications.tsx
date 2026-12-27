import {useState} from 'react';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import BasicHeader from '../components/BasicHeader.tsx';
import Button from '../components/buttons/Button.tsx';
import {useAuth} from '../hooks/useAuth.ts';
import {
    usePushNotifications,
    type PushStatus,
} from '../hooks/usePushNotifications.ts';
import {
    formatReminderTime,
    getReminderPreferences,
    remainingPauseDays,
    setReminderPause,
    stopReminderPause,
    timeZones,
    updateReminderPreferences,
    weekdays,
    type ReminderChanges,
    type ReminderPreferences,
} from '../services/reminderPreferences.ts';
import {showToast, ToastSeverity} from '../services/toast.ts';

const messages: Partial<Record<PushStatus, string>> = {
    loading: 'Vérification des notifications...',
    unsupported:
        'Les notifications push ne sont pas prises en charge dans ce navigateur ou ce contexte',
    denied: 'Les notifications sont bloquées. Modifiez les autorisations de ce site dans les paramètres du navigateur',
    error: 'Impossible de vérifier ou de modifier les notifications. Vérifiez votre connexion et réessayez',
};

const inputClass =
    'rounded-xl bg-background px-3 py-2 border border-border focus-visible:outline-2 focus-visible:outline-primary-6';

export default function Notifications() {
    const {isAuthenticated, isLoading: authLoading} = useAuth();
    const {status, enabled, busy, toggle, retry} =
        usePushNotifications(isAuthenticated);
    const queryClient = useQueryClient();
    const {
        data: preferences,
        isLoading: preferencesLoading,
        isError,
        refetch,
    } = useQuery({
        queryKey: ['reminder-preferences'],
        queryFn: getReminderPreferences,
        enabled: isAuthenticated,
        retry: false,
        meta: {handleError: () => true},
    });
    const [saving, setSaving] = useState(false);
    const [pauseDays, setPauseDays] = useState('1');

    const save = async (
        operation: () => Promise<Partial<ReminderPreferences>>,
        failure: string,
    ) => {
        if (saving) return;
        setSaving(true);
        try {
            const updated = await operation();
            queryClient.setQueryData<ReminderPreferences>(
                ['reminder-preferences'],
                (old) => (old ? {...old, ...updated} : old),
            );
        } catch {
            showToast({
                title: 'Modification impossible',
                label: failure,
                severity: ToastSeverity.Warning,
            });
        } finally {
            setSaving(false);
        }
    };

    const update = (changes: ReminderChanges, failure: string) => {
        if (preferences)
            void save(() => updateReminderPreferences(changes), failure);
    };

    const changePush = async () => {
        try {
            await toggle();
        } catch {
            showToast({
                title: 'Modification impossible',
                label: 'Impossible de modifier les notifications de cet appareil.',
                severity: ToastSeverity.Warning,
            });
        }
    };

    const remaining = preferences
        ? remainingPauseDays(preferences.resumeDate, preferences.timeZone)
        : 0;
    const unavailable = busy || (status !== 'ready' && status !== 'enabled');

    return (
        <>
            <BasicHeader to="/profile" />
            <h1 className="text-3xl mb-5">Notifications</h1>
            <div className="rounded-2xl bg-background-surface p-4 mb-4">
                Il est encouragé d’activer les notifications pour tirer un
                maximum du journal de réflexion. L’expérience est encore
                meilleure en ajoutant le site web sur l’écran d’accueil.
            </div>
            {!authLoading && !isAuthenticated ? (
                <p>Connectez-vous pour gérer vos notifications.</p>
            ) : (
                <>
                    <div className="rounded-2xl bg-background-surface p-4">
                        <div className="flex items-center justify-between gap-4">
                            <span id="notification-label">Notifications</span>
                            <button
                                type="button"
                                role="switch"
                                aria-labelledby="notification-label"
                                aria-describedby={
                                    messages[status]
                                        ? 'notification-status'
                                        : undefined
                                }
                                aria-checked={enabled}
                                disabled={unavailable}
                                onClick={() => void changePush()}
                                className={`relative h-8 w-14 rounded-full transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-primary-6 ${enabled ? 'bg-primary-5' : 'bg-zinc-500'}`}
                            >
                                <span
                                    className={`absolute top-1 size-6 rounded-full bg-white transition-transform ${enabled ? 'left-1 translate-x-6' : 'left-1'}`}
                                />
                            </button>
                        </div>
                        {messages[status] && (
                            <p
                                id="notification-status"
                                role="status"
                                className="mt-3 text-sm"
                            >
                                {messages[status]}
                            </p>
                        )}
                        {status === 'error' && (
                            <Button
                                label="Réessayer les notifications"
                                variant="outline"
                                onClick={retry}
                            />
                        )}
                    </div>
                    {status === 'enabled' && preferencesLoading && (
                        <p role="status" className="mt-4">
                            Chargement des préférences de rappel...
                        </p>
                    )}
                    {isError && (
                        <div role="alert" className="mt-4">
                            <p>
                                Impossible de charger les préférences de rappel.
                            </p>
                            <Button
                                label="Réessayer"
                                variant="outline"
                                onClick={() => void refetch()}
                            />
                        </div>
                    )}
                    {status === 'enabled' && preferences && (
                        <div className="mt-4 rounded-2xl bg-background-surface p-4 flex flex-col gap-6">
                            <div className="flex flex-col gap-2">
                                <label htmlFor="reminder-time">Heure</label>
                                <select
                                    id="reminder-time"
                                    className={inputClass}
                                    disabled={saving}
                                    value={preferences.reminderMinutes}
                                    onChange={(event) =>
                                        update(
                                            {
                                                reminderMinutes: Number(
                                                    event.target.value,
                                                ),
                                            },
                                            'Impossible d’enregistrer l’heure du rappel.',
                                        )
                                    }
                                >
                                    {Array.from(
                                        {length: 96},
                                        (_, index) => index * 15,
                                    ).map((minutes) => (
                                        <option key={minutes} value={minutes}>
                                            {formatReminderTime(minutes)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <fieldset disabled={saving}>
                                <legend className="mb-3">
                                    Jour de la semaine
                                </legend>
                                <div className="flex justify-between gap-1">
                                    {weekdays.map((day) => {
                                        const selected =
                                            preferences.weekdays.includes(
                                                day.id,
                                            );
                                        return (
                                            <button
                                                key={day.id}
                                                type="button"
                                                aria-label={day.label}
                                                aria-pressed={selected}
                                                className={`size-10 rounded-full focus-visible:outline-2 focus-visible:outline-primary-6 ${selected ? 'bg-primary-3 text-primary-9' : 'bg-background'}`}
                                                onClick={() =>
                                                    update(
                                                        {
                                                            weekdays: selected
                                                                ? preferences.weekdays.filter(
                                                                      (item) =>
                                                                          item !==
                                                                          day.id,
                                                                  )
                                                                : [
                                                                      ...preferences.weekdays,
                                                                      day.id,
                                                                  ],
                                                        },
                                                        'Impossible d’enregistrer les jours de rappel.',
                                                    )
                                                }
                                            >
                                                {day.label[0]}
                                            </button>
                                        );
                                    })}
                                </div>
                            </fieldset>
                            <div className="flex flex-col gap-2">
                                <label htmlFor="reminder-zone">
                                    Fuseau horaire
                                </label>
                                <select
                                    id="reminder-zone"
                                    className={inputClass}
                                    disabled={saving}
                                    value={preferences.timeZone}
                                    onChange={(event) =>
                                        update(
                                            {timeZone: event.target.value},
                                            'Impossible d’enregistrer le fuseau horaire.',
                                        )
                                    }
                                >
                                    {timeZones(preferences.timeZone).map(
                                        (zone) => (
                                            <option key={zone} value={zone}>
                                                {zone}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </div>
                            {remaining > 0 ? (
                                <div className="flex flex-col items-start gap-3">
                                    <p>
                                        En pause pendant encore {remaining}{' '}
                                        {remaining === 1 ? 'jour' : 'jours'}
                                    </p>
                                    <Button
                                        label="Arrêter la pause"
                                        variant="outline"
                                        disabled={saving}
                                        onClick={() =>
                                            void save(
                                                stopReminderPause,
                                                'Impossible d’arrêter la pause.',
                                            )
                                        }
                                    />
                                </div>
                            ) : (
                                <form
                                    className="flex flex-col items-start gap-3"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        const days = Number(pauseDays);
                                        if (
                                            !Number.isInteger(days) ||
                                            days < 1 ||
                                            days > 30
                                        )
                                            return;
                                        void save(
                                            () => setReminderPause(days),
                                            'Impossible de mettre les notifications en pause.',
                                        );
                                    }}
                                >
                                    <label htmlFor="pause-days">
                                        Mettre les notifications en pause
                                        pendant
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            id="pause-days"
                                            type="number"
                                            min="1"
                                            max="30"
                                            step="1"
                                            required
                                            className={`${inputClass} w-20`}
                                            value={pauseDays}
                                            disabled={saving}
                                            onChange={(event) =>
                                                setPauseDays(event.target.value)
                                            }
                                        />
                                        <span>jours</span>
                                        <Button
                                            type="submit"
                                            label="Valider"
                                            variant="outline"
                                            disabled={saving}
                                        />
                                    </div>
                                </form>
                            )}
                        </div>
                    )}
                </>
            )}
        </>
    );
}
