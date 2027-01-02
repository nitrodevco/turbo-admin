import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import { LoginPage } from '#/auth/LoginPage';
import { RequireSession } from '#/auth/RequireSession';
import { SetupPage } from '#/auth/SetupPage';
import { ToTab } from '#/components/ToTab';
import { Loading } from '#/components/ui';
import { PlaceHome } from '#/layout/PlaceHome';
import { PlacePage } from '#/layout/PlacePage';
import { Shell } from '#/layout/Shell';
import { AccountPage } from '#/pages/AccountPage';
import { AppearanceTextsPage } from '#/pages/appearance/AppearanceTextsPage';
import { ChatBubblesPage } from '#/pages/appearance/ChatBubblesPage';
import { ImagesPage } from '#/pages/appearance/ImagesPage';
import { ThemeStudioPage } from '#/pages/appearance/studio/ThemeStudioPage';
import { ThemesPage } from '#/pages/appearance/ThemesPage';
import { ApprovalPage } from '#/pages/approvals/ApprovalPage';
import { ApprovalsPage } from '#/pages/approvals/ApprovalsPage';
import { CampaignsPage } from '#/pages/campaigns/CampaignsPage';
import { CatalogPage } from '#/pages/catalog/CatalogPage';
import { DiscountsPage } from '#/pages/catalog/DiscountsPage';
import { RecyclerPage } from '#/pages/catalog/RecyclerPage';
import { SongsPage } from '#/pages/catalog/SongsPage';
import { VouchersPage } from '#/pages/catalog/VouchersPage';
import { ChatlogPage } from '#/pages/ChatlogPage';
import { ClientPage } from '#/pages/client/ClientPage';
import { CommandLogPage } from '#/pages/CommandLogPage';
import { ConsolePage } from '#/pages/ConsolePage';
import { AchievementsTab } from '#/pages/content/AchievementsTab';
import { BadgesTab } from '#/pages/content/BadgesTab';
import { CurrenciesTab } from '#/pages/content/CurrenciesTab';
import { DailyTasksTab } from '#/pages/content/DailyTasksTab';
import { NavigatorTab } from '#/pages/content/NavigatorTab';
import { PublicRoomsTab } from '#/pages/content/PublicRoomsTab';
import { QuestsTab } from '#/pages/content/QuestsTab';
import { CurrencyLogPage } from '#/pages/CurrencyLogPage';
import { DashboardPage } from '#/pages/DashboardPage';
import { DatabasePage } from '#/pages/DatabasePage';
import { LibraryPage } from '#/pages/gamedata/LibraryPage';
import { TextsPage } from '#/pages/gamedata/TextsPage';
import { UpdatesPage } from '#/pages/gamedata/UpdatesPage';
import { BadgePartsPage } from '#/pages/groups/BadgePartsPage';
import { GroupPage as GuildPage } from '#/pages/groups/GroupPage';
import { GroupsPage as GuildsPage } from '#/pages/groups/GroupsPage';
import { HotelViewPage } from '#/pages/hotel-view/HotelViewPage';
import { HotelUpdatesPage } from '#/pages/HotelUpdatesPage';
import { ImportPage } from '#/pages/import/ImportPage';
import { MessagesPage } from '#/pages/MessagesPage';
import { NoticesPage } from '#/pages/notices/NoticesPage';
import { OnlineRewardsPage } from '#/pages/online-rewards/OnlineRewardsPage';
import { MakePackPage } from '#/pages/packs/MakePackPage';
import { PacksPage } from '#/pages/packs/PacksPage';
import { GroupPage } from '#/pages/permissions/GroupPage';
import { GroupsPage } from '#/pages/permissions/GroupsPage';
import { LogPage, NodesPage, SearchPage } from '#/pages/permissions/LookupPages';
import { PlayerPage } from '#/pages/permissions/PlayerPage';
import { PlayersPage } from '#/pages/permissions/PlayersPage';
import { PlayerPage as PlayerProfilePage } from '#/pages/players/PlayerPage';
import { PlayersPage as PlayerListPage } from '#/pages/players/PlayersPage';
import { PluginAiPage } from '#/pages/PluginAiPage';
import { PluginPage } from '#/pages/plugins/PluginPage';
import { PluginSchedulePage } from '#/pages/PluginSchedulePage';
import { PluginsPage } from '#/pages/PluginsPage';
import { ReportPage } from '#/pages/reports/ReportPage';
import { ReportsPage } from '#/pages/reports/ReportsPage';
import { WordFilterPage } from '#/pages/reports/WordFilterPage';
import { RewardTracksPage } from '#/pages/reward-tracks/RewardTracksPage';
import { RoomBotsPage } from '#/pages/rooms/RoomBotsPage';
import { RoomFurniturePage } from '#/pages/rooms/RoomFurniturePage';
import { RoomModelsPage } from '#/pages/rooms/RoomModelsPage';
import { RoomPage } from '#/pages/rooms/RoomPage';
import { RoomPetsPage } from '#/pages/rooms/RoomPetsPage';
import { RoomPollsPage } from '#/pages/rooms/RoomPollsPage';
import { RoomSettingsPage } from '#/pages/rooms/RoomSettingsPage';
import { RoomsPage } from '#/pages/rooms/RoomsPage';
import { RoomVisitsPage } from '#/pages/RoomVisitsPage';
import { SanctionsLogPage } from '#/pages/SanctionsLogPage';
import { SettingsPage } from '#/pages/settings/SettingsPage';
import { StaffPage } from '#/pages/StaffPage';

// Their charts are a large library that no other page needs, so they load when opened.
const PerformancePage = lazy(() => import('#/pages/PerformancePage').then(x => ({ default: x.PerformancePage })));
const ClientHealthPage = lazy(() => import('#/pages/telemetry/ClientHealthPage').then(x => ({ default: x.ClientHealthPage })));
const UsagePage = lazy(() => import('#/pages/telemetry/UsagePage').then(x => ({ default: x.UsagePage })));
const TelemetryRoomPage = lazy(() => import('#/pages/telemetry/TelemetryDrillPages').then(x => ({ default: x.TelemetryRoomPage })));
const TelemetryPlayerPage = lazy(() => import('#/pages/telemetry/TelemetryDrillPages').then(x => ({ default: x.TelemetryPlayerPage })));

export const App = () => (
    <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/setup" element={<SetupPage />} />
        <Route element={<RequireSession><Shell /></RequireSession>}>
            <Route index element={<DashboardPage />} />
            <Route path="performance" element={<Suspense fallback={<Loading />}><PerformancePage /></Suspense>} />
            <Route path="client-health" element={<Suspense fallback={<Loading />}><ClientHealthPage /></Suspense>} />
            <Route path="client-health/rooms/:id" element={<Suspense fallback={<Loading />}><TelemetryRoomPage /></Suspense>} />
            <Route path="client-health/players/:id" element={<Suspense fallback={<Loading />}><TelemetryPlayerPage /></Suspense>} />
            <Route path="usage" element={<Suspense fallback={<Loading />}><UsagePage /></Suspense>} />
            <Route path="rooms" element={<RoomsPage />} />
            <Route path="rooms/navigator" element={<PlacePage><NavigatorTab /></PlacePage>} />
            <Route path="rooms/public" element={<PlacePage><PublicRoomsTab /></PlacePage>} />
            <Route path="rooms/models" element={<RoomModelsPage />} />
            <Route path="rooms/polls" element={<RoomPollsPage />} />
            <Route path="rooms/:id" element={<ToTab to="overview" />} />
            <Route path="rooms/:id/overview" element={<RoomPage />} />
            <Route path="rooms/:id/furniture" element={<RoomFurniturePage />} />
            <Route path="rooms/:id/bots" element={<RoomBotsPage />} />
            <Route path="rooms/:id/pets" element={<RoomPetsPage />} />
            <Route path="rooms/:id/settings" element={<RoomSettingsPage />} />
            <Route path="players" element={<PlayerListPage />} />
            <Route path="players/:id/:tab?" element={<PlayerProfilePage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="reports/:id" element={<ReportPage />} />
            <Route path="approvals" element={<ApprovalsPage />} />
            <Route path="approvals/:id" element={<ApprovalPage />} />
            <Route path="word-filter" element={<WordFilterPage />} />
            <Route path="groups" element={<GuildsPage />} />
            <Route path="groups/badge-parts" element={<BadgePartsPage />} />
            <Route path="groups/:id" element={<GuildPage />} />
            <Route path="catalog" element={<PlaceHome />} />
            <Route path="catalog/:view/:sub?" element={<CatalogPage />} />
            <Route path="catalog/discounts" element={<DiscountsPage />} />
            <Route path="catalog/vouchers" element={<VouchersPage />} />
            <Route path="catalog/currencies" element={<PlacePage><CurrenciesTab /></PlacePage>} />
            <Route path="catalog/recycler" element={<RecyclerPage />} />
            <Route path="catalog/songs" element={<SongsPage />} />
            <Route path="rewards" element={<PlaceHome />} />
            <Route path="rewards/achievements" element={<PlacePage><AchievementsTab /></PlacePage>} />
            <Route path="rewards/badges" element={<PlacePage><BadgesTab /></PlacePage>} />
            <Route path="rewards/quests" element={<PlacePage><QuestsTab /></PlacePage>} />
            <Route path="rewards/daily-tasks" element={<PlacePage><DailyTasksTab /></PlacePage>} />
            <Route path="rewards/tracks" element={<RewardTracksPage />} />
            <Route path="rewards/tracks/:id/:tab?" element={<RewardTracksPage />} />
            <Route path="rewards/calendars/:id?" element={<CampaignsPage />} />
            <Route path="rewards/online" element={<OnlineRewardsPage />} />
            <Route path="gamedata/updates/:tab?" element={<UpdatesPage />} />
            <Route path="gamedata/library/:tab?" element={<LibraryPage />} />
            {/* Products, texts and variables: the files the client reads, each by its name. */}
            <Route path="gamedata/:tab" element={<TextsPage />} />
            <Route path="hotel-view/:group?/:view?" element={<HotelViewPage />} />
            <Route path="notices/:key?" element={<NoticesPage />} />
            <Route path="import" element={<ImportPage />} />
            <Route path="packs" element={<PacksPage />} />
            <Route path="packs/make" element={<MakePackPage />} />
            <Route path="settings/:tab?" element={<SettingsPage />} />
            <Route path="updates" element={<HotelUpdatesPage />} />
            <Route path="database" element={<DatabasePage />} />
            <Route path="client" element={<ClientPage />} />
            {/* Its tabs, and the page of the packet ids, before they were all on that one. */}
            <Route path="client/:tab" element={<Navigate to="/client" replace />} />
            <Route path="packet-ids" element={<Navigate to="/client" replace />} />
            <Route path="plugins" element={<PluginsPage />} />
            <Route path="plugins/schedule" element={<PluginSchedulePage />} />
            <Route path="plugins/ai" element={<PluginAiPage />} />
            <Route path="appearance/studio" element={<ThemeStudioPage />} />
            <Route path="appearance/themes" element={<ThemesPage />} />
            <Route path="appearance/images/:key?" element={<ImagesPage />} />
            <Route path="appearance/texts/:tab?" element={<AppearanceTextsPage />} />
            <Route path="appearance/chat-bubbles" element={<ChatBubblesPage />} />
            <Route path="plugin/:key/:page" element={<PluginPage />} />
            <Route path="plugin/:key/:page/:id" element={<PluginPage />} />
            <Route path="logs" element={<PlaceHome />} />
            <Route path="logs/command-log" element={<CommandLogPage />} />
            <Route path="logs/chat-log" element={<ChatlogPage />} />
            <Route path="logs/messages" element={<MessagesPage />} />
            <Route path="logs/currency-log" element={<CurrencyLogPage />} />
            <Route path="logs/room-visits" element={<RoomVisitsPage />} />
            <Route path="logs/sanctions" element={<SanctionsLogPage />} />
            <Route path="logs/permission-log" element={<LogPage />} />
            <Route path="console" element={<ConsolePage />} />
            <Route path="permissions" element={<PlaceHome />} />
            <Route path="permissions/groups" element={<GroupsPage />} />
            <Route path="permissions/groups/:name" element={<GroupPage />} />
            <Route path="permissions/players" element={<PlayersPage />} />
            <Route path="permissions/players/:id" element={<PlayerPage />} />
            <Route path="permissions/search" element={<SearchPage />} />
            <Route path="permissions/nodes" element={<NodesPage />} />
            <Route path="staff" element={<StaffPage />} />
            <Route path="account" element={<AccountPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
);
