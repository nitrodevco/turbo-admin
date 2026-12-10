import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';

import { LoginPage } from '#/auth/LoginPage';
import { RequireSession } from '#/auth/RequireSession';
import { SetupPage } from '#/auth/SetupPage';
import { ToTab } from '#/components/ToTab';
import { Loading } from '#/components/ui';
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
import { SongsPage } from '#/pages/catalog/SongsPage';
import { VouchersPage } from '#/pages/catalog/VouchersPage';
import { ChatlogPage } from '#/pages/ChatlogPage';
import { CommandLogPage } from '#/pages/CommandLogPage';
import { ConsolePage } from '#/pages/ConsolePage';
import { ContentPage } from '#/pages/content/ContentPage';
import { CurrencyLogPage } from '#/pages/CurrencyLogPage';
import { DashboardPage } from '#/pages/DashboardPage';
import { DatabasePage } from '#/pages/DatabasePage';
import { LibraryPage } from '#/pages/gamedata/LibraryPage';
import { MediaLibraryPage } from '#/pages/gamedata/MediaLibraryPage';
import { TextsPage } from '#/pages/gamedata/TextsPage';
import { UpdatesPage } from '#/pages/gamedata/UpdatesPage';
import { BadgePartsPage } from '#/pages/groups/BadgePartsPage';
import { GroupPage as GuildPage } from '#/pages/groups/GroupPage';
import { GroupsPage as GuildsPage } from '#/pages/groups/GroupsPage';
import { HotelViewPage } from '#/pages/hotel-view/HotelViewPage';
import { LogsHome } from '#/pages/LogsHome';
import { MessagesPage } from '#/pages/MessagesPage';
import { NoticesPage } from '#/pages/notices/NoticesPage';
import { OnlineRewardsPage } from '#/pages/online-rewards/OnlineRewardsPage';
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
import { RoomPage } from '#/pages/rooms/RoomPage';
import { RoomPetsPage } from '#/pages/rooms/RoomPetsPage';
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
            <Route path="catalog" element={<ToTab to="editor" />} />
            <Route path="catalog/:view/:sub?" element={<CatalogPage />} />
            <Route path="catalog/vouchers" element={<VouchersPage />} />
            <Route path="catalog/songs" element={<SongsPage />} />
            <Route path="catalog/discounts" element={<DiscountsPage />} />
            {/* Tabs merged into others keep their old addresses. */}
            <Route path="gamedata/updates/files" element={<ToTab to="../gamedata" />} />
            <Route path="gamedata/updates/broken" element={<ToTab to="../checks" />} />
            <Route path="gamedata/updates/sources" element={<ToTab to="../publish" />} />
            <Route path="gamedata/updates/:tab?" element={<UpdatesPage />} />
            <Route path="gamedata/library/:tab?" element={<LibraryPage />} />
            <Route path="gamedata/media" element={<MediaLibraryPage />} />
            {/* Publish is a tab of Sync & publish, its own tabs with it (Targets is Publish). */}
            <Route path="gamedata/publish" element={<ToTab to="../updates/publish" />} />
            <Route path="gamedata/publish/targets" element={<ToTab to="../../updates/publish" />} />
            <Route path="gamedata/publish/files" element={<ToTab to="../../updates/gamedata" />} />
            <Route path="gamedata/publish/checks" element={<ToTab to="../../updates/checks" />} />
            <Route path="gamedata/publish/broken" element={<ToTab to="../../updates/checks" />} />
            {/* Products, texts and variables: the files the client reads, each by its name. */}
            <Route path="gamedata/:tab" element={<TextsPage />} />
            <Route path="hotel-view/:group?/:view?" element={<HotelViewPage />} />
            <Route path="notices/:key?" element={<NoticesPage />} />
            <Route path="reward-tracks" element={<RewardTracksPage />} />
            <Route path="reward-tracks/import" element={<RewardTracksPage importing />} />
            <Route path="reward-tracks/:id/:tab?" element={<RewardTracksPage />} />
            <Route path="online-rewards" element={<OnlineRewardsPage />} />
            <Route path="campaigns/:id?" element={<CampaignsPage />} />
            <Route path="content/:tab?" element={<ContentPage />} />
            <Route path="settings/:tab?" element={<SettingsPage />} />
            <Route path="database" element={<DatabasePage />} />
            <Route path="plugins" element={<PluginsPage />} />
            <Route path="plugins/schedule" element={<PluginSchedulePage />} />
            <Route path="plugins/ai" element={<PluginAiPage />} />
            <Route path="appearance/studio" element={<ThemeStudioPage />} />
            <Route path="appearance/themes" element={<ThemesPage />} />
            {/* Windows & skins, then Skins, are gone: windows, skins and pictures are the Theme studio's (`?skin=`). */}
            <Route path="appearance/windows" element={<ToTab to="../studio" />} />
            <Route path="appearance/windows/windows" element={<ToTab to="../../studio" />} />
            <Route path="appearance/windows/skins" element={<ToTab to="../../studio" />} />
            <Route path="appearance/windows/pictures" element={<Navigate to="/appearance/studio?skin=pictures" replace />} />
            <Route path="appearance/skins" element={<ToTab to="../studio" />} />
            <Route path="appearance/skins/skins" element={<ToTab to="../../studio" />} />
            <Route path="appearance/skins/pictures" element={<Navigate to="/appearance/studio?skin=pictures" replace />} />
            {/* Template patches are the Themes page's, under the themes (`?show=outdated`, `#<theme>` kept). */}
            <Route path="appearance/patches" element={<ToTab to="../themes" />} />
            <Route path="appearance/images/:key?" element={<ImagesPage />} />
            <Route path="appearance/texts/:tab?" element={<AppearanceTextsPage />} />
            <Route path="appearance/chat-bubbles" element={<ChatBubblesPage />} />
            <Route path="plugin/:key/:page" element={<PluginPage />} />
            <Route path="plugin/:key/:page/:id" element={<PluginPage />} />
            <Route path="logs" element={<LogsHome />} />
            <Route path="logs/command-log" element={<CommandLogPage />} />
            <Route path="logs/chat-log" element={<ChatlogPage />} />
            <Route path="logs/messages" element={<MessagesPage />} />
            <Route path="logs/currency-log" element={<CurrencyLogPage />} />
            <Route path="logs/room-visits" element={<RoomVisitsPage />} />
            <Route path="logs/sanctions" element={<SanctionsLogPage />} />
            <Route path="logs/permission-log" element={<LogPage />} />
            <Route path="console" element={<ConsolePage />} />
            <Route path="permissions" element={<ToTab to="groups" />} />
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
