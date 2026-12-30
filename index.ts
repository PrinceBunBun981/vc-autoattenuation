import { definePluginSettings } from "@api/Settings";
import definePlugin, { makeRange, OptionType } from "@utils/types";
import { VoiceState } from "@vencord/discord-types/src/stores";
import { findByPropsLazy } from "@webpack";
import { AuthenticationStore, ChannelStore, PermissionStore, UserStore, VoiceStateStore } from "@webpack/common/stores";
import { PermissionsBits } from "@webpack/common/utils";

const { setServerMute, setServerDeaf } = findByPropsLazy("setServerMute", "setServerDeaf");

const settings = definePluginSettings({
    automaticallyUnmuteWhenServerMuted: {
        type: OptionType.BOOLEAN,
        default: true,
        description: "Whether to automatically unmute yourself if you get server muted."
    },
    automaticallyUndeafenWhenServerDeafened: {
        type: OptionType.BOOLEAN,
        default: true,
        description: "Whether to automatically undeafen yourself if you get server deafened."
    },
    minimumDelay: {
        type: OptionType.SLIDER,
        description: "Minimum delay in seconds before unmuting or undeafening.",
        markers: makeRange(0.5, 5, 0.5),
        stickToMarkers: true,
        default: 0.5
    },
    maximumDelay: {
        type: OptionType.SLIDER,
        description: "Maximum delay in seconds before unmuting or undeafening.",
        markers: makeRange(0.5, 5, 0.5),
        stickToMarkers: true,
        default: 1
    }
});

export default definePlugin({
    name: "AutoAttenuation",
    description: "Automatically unmutes and undeafens you in server voice channels if you get server muted or deafened.",
    authors: [
        {
            id: 644298972420374528n,
            name: "Nick"
        }
    ],
    settings,
    flux: {
        VOICE_STATE_UPDATES({ voiceStates }: { voiceStates: VoiceState[]; }) {
            const { automaticallyUnmuteWhenServerMuted, automaticallyUndeafenWhenServerDeafened, minimumDelay, maximumDelay } = settings.store;
            if (!automaticallyUnmuteWhenServerMuted && !automaticallyUndeafenWhenServerDeafened) return;

            const currentUserId = UserStore.getCurrentUser()?.id;
            if (!currentUserId) return;

            const currentSessionId = AuthenticationStore.getSessionId();
            if (!currentSessionId) return;

            for (const state of voiceStates) {
                const { userId, guildId, channelId, sessionId, mute, deaf } = state;
                if (sessionId !== currentSessionId || userId !== currentUserId || (!mute && !deaf)) continue;

                const channel = ChannelStore.getChannel(channelId!);
                if (!channel) continue;

                const unmute = automaticallyUnmuteWhenServerMuted && mute;
                const undeafen = automaticallyUndeafenWhenServerDeafened && deaf;

                if (unmute || undeafen) {
                    const delay = Math.random() * (maximumDelay - minimumDelay) + minimumDelay;
                    setTimeout(() => {
                        const latestVoiceState = VoiceStateStore.getVoiceStateForUser(currentUserId);
                        if (!latestVoiceState) return;

                        if (unmute && latestVoiceState.mute && PermissionStore.can(PermissionsBits.MUTE_MEMBERS, channel)) {
                            setServerMute(guildId, currentUserId, false);
                        }
                        if (undeafen && latestVoiceState.deaf && PermissionStore.can(PermissionsBits.DEAFEN_MEMBERS, channel)) {
                            setServerDeaf(guildId, currentUserId, false);
                        }
                    }, delay * 1000);
                }
            }
        }
    },
});