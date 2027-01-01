import {FastifyInstance} from 'fastify';
import healthRoutes from './health';
import questionsRoutes from './questions';
import answersRoutes from './answers';
import calendarRoutes from './calendar';
import authenticationRoutes from './authentication';
import adminAuthenticationRoutes from './admin-authentication';
import adminStatsRoutes from './admin-stats';
import pushSubscriptionRoutes from './push-subscriptions';
import reminderPreferenceRoutes from './reminder-preferences';
import reminderJobRoutes from './reminder-job';

export default async function routes(fastify: FastifyInstance) {
    await fastify.register(healthRoutes);
    await fastify.register(questionsRoutes);
    await fastify.register(answersRoutes);
    await fastify.register(authenticationRoutes);
    await fastify.register(adminAuthenticationRoutes);
    await fastify.register(adminStatsRoutes);
    await fastify.register(calendarRoutes);
    await fastify.register(pushSubscriptionRoutes);
    await fastify.register(reminderPreferenceRoutes);
    await fastify.register(reminderJobRoutes);
}
