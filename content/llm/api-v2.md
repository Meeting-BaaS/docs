# api-v2 Documentation

Documentation for api-v2.

## Alerts

Configure alerts to monitor bot operations, resource usage, and webhook delivery health

### Source: ./content/docs/api-v2/alerts.mdx


Alerts notify you when something goes wrong or when resource thresholds are reached. Configure alert rules from your dashboard to receive email notifications and HTTP callbacks in real-time.

## Overview

The alerts system monitors two categories of events:

- **Operational alerts** detect errors during bot operations — failed joins, recording failures, crashes, and more
- **Threshold alerts** monitor resource metrics like token balance, daily bot usage, and calendar connections

Each alert rule defines what to monitor, when to trigger, how to notify you, and how often.

## Creating an Alert Rule

Navigate to **Alerts** in your dashboard to create a new rule. Each rule requires:

1. **Alert type** — what to monitor (see [Alert Types](#alert-types) below)
2. **Threshold** — the value that triggers the alert
3. **Delivery channels** — where to send notifications (email, callback, or both)
4. **Cooldown** — minimum time between consecutive alerts (1–1440 minutes, default: 15 minutes)

At least one delivery channel (email or callback) is required.

## Alert Types

### Operational Alerts

Operational alerts count error occurrences and fire when the count reaches your configured threshold. The same cooldown window is used for both counting events and suppressing repeated alerts after delivery (see [Cooldown and Suppression](#cooldown-and-suppression) below). For example, "alert me when bot crashes reach 3 occurrences within 15 minutes."

| Alert Type | Description | Common Triggers |
|------------|-------------|-----------------|
| Bot Join Failed | Bot could not join the meeting | Invalid meeting URL, meeting ended before bot joined, login required, waiting for host timeout, bot not accepted |
| Recording Failed | Bot joined but could not record | Recording rights not granted, recording start timeout, host cannot grant permission |
| Zoom Credential Error | Zoom authentication failure | Invalid JWT token, SDK auth failed, access token error |
| Bot Crash | Bot process exited unexpectedly | Out of memory, force killed, general error |
| Transcription Failed | Transcription service error | Provider returned an error after recording completed |
| Calendar Sync Error | Calendar synchronization failure | OAuth token expired, provider API error |
| Meet Login Unavailable | No authenticated Google Meet login slot was available | Round-robin pool saturated, no active login matched, bot failed with `MEET_LOGIN_UNAVAILABLE` |
| Webhook Delivery Exhausted | All webhook retry attempts failed | Endpoint unreachable, returning errors consistently |

<Callout type="info">
The **Webhook Delivery Exhausted** alert is particularly important — each time a webhook message exhausts all retry attempts, the alert metric increments. If cooldown is active, additional exhausted deliveries are aggregated into the `suppressed_count` and reported when the next alert fires. This gives you visibility into endpoint health well before the 5-day auto-disable threshold. See [Webhook Auto-Disable](/docs/api-v2/webhooks#auto-disable) for details.
</Callout>

### Threshold Alerts

Threshold alerts fire when a resource metric crosses a configured boundary. They support both `>=` (greater than or equal) and `<=` (less than or equal) operators.

| Alert Type | Description | Example Use Case |
|------------|-------------|------------------|
| Daily Bot Cap | Number of bots created today | "Alert me when daily bots reach 90% of my plan limit" |
| Token Balance | Current token balance | "Alert me when tokens drop below 1000" |
| Calendar Connections | Number of connected calendars | "Alert me when calendar connections reach my plan limit" |
| Meet Login Utilization | Concurrency used across your Google Meet login pool | "Alert me when meet login utilization reaches 70%" |

### Meet login alerts

If you run [authenticated Google Meet bots](/docs/api-v2/authenticated-bots/meet), two alert types help you keep the authentication pool healthy. Configure these **before** you rely on the pool in production — together they warn you as it fills up and tell you the moment it overflows.

| Alert | Category | What it tracks | Recommended setup |
|-------|----------|----------------|-------------------|
| **Meet Login Utilization** | Threshold | The percentage of your pool's concurrent capacity in use (`utilization_pct` from [`GET /v2/meet-logins/utilization`](/docs/api-v2/reference/meet-logins/getMeetLoginUtilization)). | `>= 70%`, so you have time to add logins before saturation. |
| **Meet Login Unavailable** | Operational | Bots that failed to get an authenticated login slot because the pool was saturated (`MEET_LOGIN_UNAVAILABLE`). | `>= 1` occurrence, to hear about saturation immediately. |

Use the **Meet Login Utilization** alert as the early warning and **Meet Login Unavailable** as the safety net. When either fires, add more meet logins to the pool (each login adds capacity) or reduce concurrent bot dispatch. See [Sending Authenticated Bots → Monitoring pool utilization](/docs/api-v2/authenticated-bots/meet/sending-authenticated-bots#monitoring-pool-utilization) for how capacity and round-robin assignment work.

## Delivery Channels

Each alert rule can use one or both delivery channels:

### Email

Configure up to 10 email recipients per rule. When an alert fires, all recipients receive an email containing:

- Alert rule name
- Current metric value and threshold
- Number of suppressed alerts during the cooldown period (if any)
- Direct link to the dashboard

### Callback

Configure an HTTP endpoint to receive alert notifications programmatically. Callbacks are sent as `POST` requests with a JSON payload:

```json
{
  "alert_rule_id": "550e8400-e29b-41d4-a716-446655440000",
  "alert_rule_name": "Bot Crash Monitor",
  "alert_type": "bot_crash",
  "category": "operational",
  "triggered_at": "2025-01-15T10:30:00.000Z",
  "current_value": 3,
  "threshold_value": 3,
  "suppressed_count": 0,
  "message": "Bot Crash: 3 occurrence(s) reached threshold of 3"
}
```

If you configure a `secret` on the callback, it is included as the `x-mb-alert-secret` header for verification.

**Callback retry behavior:**
- 4 total attempts (initial + 3 retries)
- Retry delays: 1 second, 5 seconds, 15 seconds
- Only retries on network errors and 5xx server responses
- Does **not** retry on 4xx client errors
- 30-second request timeout

## Cooldown and Suppression

The cooldown period (default: 15 minutes) serves a dual purpose — it is both the **counting window** for accumulating events toward a threshold and the **suppression window** that prevents repeated alerts after delivery.

**How it works:**

1. Events are counted within a rolling window equal to the cooldown period
2. When the count reaches the threshold, the alert fires and delivery begins
3. After delivery, the cooldown starts — additional events during this period are **counted but not delivered**
4. When the cooldown expires and the next trigger occurs, the alert fires again with a `suppressed_count` showing how many events were batched during the suppression period

<Callout type="info">
The system intentionally uses the same time window for both event accumulation (pre-trigger) and post-delivery suppression. For example, with a threshold of `>= 3` and a 15-minute cooldown, the system counts occurrences within a 15-minute window. Once 3 events are reached and the alert fires, the same 15-minute period becomes the suppression window.
</Callout>

**Example:** You configure a "Bot Join Failed" alert with threshold `>= 1` and a 15-minute cooldown.

- `10:00` — First bot join fails → threshold met, alert fires immediately
- `10:02` — Second failure → suppressed (cooldown active)
- `10:08` — Third failure → suppressed (cooldown active)
- `10:16` — Fourth failure → cooldown expired, alert fires with `suppressed_count: 2`

## Testing Alerts

Use the **Test** button on any alert rule to send a test notification to all configured delivery channels. This verifies that your email addresses are correct and your callback endpoint is reachable.

## Alert History

Each alert rule maintains a delivery history accessible from the rule's detail page. History entries include:

- When the alert fired
- Current value at the time of trigger
- Number of suppressed events
- Delivery status for each channel (success or failure with error details)

## Limits

| Setting | Limit |
|---------|-------|
| Alert rules per team | 50 |
| Email recipients per rule | 10 |
| Cooldown range | 1–1440 minutes (24 hours) |
| Minimum threshold for operational alerts | 1 occurrence |


---

## API Keys & Permissions

Learn about API keys, permissions, and access control in Meeting BaaS v2

### Source: ./content/docs/api-v2/api-keys.mdx


API keys are used to authenticate requests to the Meeting BaaS v2 API. Each API key is associated with a team and has specific permissions that determine which endpoints can be accessed.

## API Key Authentication

All v2 API requests must include your API key in the request header:

```http
x-meeting-baas-api-key: YOUR-API-KEY
```

## Permission Types

Meeting BaaS v2 supports two permission types for API keys:

### Full Access

API keys with **Full Access** can perform all operations on all endpoints:

- Create, list, view, update, and delete bots
- Create, list, view, update, and delete scheduled bots
- Manage calendar connections and events
- Schedule and manage calendar bots
- Use all batch operation endpoints
- Manage webhooks and callbacks

**Use cases:**
- Complete application integration
- Administrative operations
- Calendar management
- Webhook configuration
- Data management and cleanup

### Sending Access

API keys with **Sending Access** are designed for bot creation only. They can only send POST requests to bot creation endpoints:

**Allowed endpoints:**
- `POST /v2/bots` - Create a bot
- `POST /v2/bots/batch` - Create multiple bots
- `POST /v2/bots/scheduled` - Schedule a bot
- `POST /v2/bots/scheduled/batch` - Schedule multiple bots
- `POST /v2/calendars/:calendar_id/bots` - Schedule a bot for a calendar event

**Not allowed:**
- Any GET requests (including listing bots, getting bot details, checking status)
- Any PATCH or DELETE requests
- Calendar management endpoints
- Webhook or callback management

**Use cases:**
- Dedicated bot creation services
- Third-party integrations that only need to send bots
- Limited-scope applications
- Security isolation (prevents accidental data deletion or viewing)

## Rate Limiting

Rate limits are applied per team (not per API key). The rate limit determines how many requests per second your team can make. GET requests are not rate limited.

Default rate limits vary by plan, but can be customized for enterprise customers.

## Daily Bot Cap

Each team has a daily bot creation limit (e.g., 75 bots/day for pay-as-you-go, 300 for pro). This limit is checked before creating each bot. If the limit is reached, subsequent bot creation requests will fail with a `429 Too Many Requests` error.

The daily bot cap resets every 24 hours based on when bots were created.

## Best Practices

1. **Use separate API keys for different environments** (development, staging, production)
2. **Use Sending Access for public-facing services** that only need to create bots
3. **Rotate API keys regularly** for security
4. **Store API keys securely** - never commit them to version control
5. **Monitor your daily bot cap** to avoid hitting limits

## Error Responses

If an API key lacks permission for an endpoint, you'll receive a `403 Forbidden` response:

```json
{
  "success": false,
  "error": "Forbidden",
  "code": "FST_ERR_FORBIDDEN",
  "statusCode": 403,
  "message": "Forbidden"
}
```



---

## Artifacts

Complete guide to all artifacts generated by Meeting BaaS v2 bots

### Source: ./content/docs/api-v2/artifacts.mdx


Meeting BaaS v2 generates various artifacts for each bot, including video recordings, audio files, transcriptions, and diarization data. All artifacts are stored securely and accessed via presigned URLs that are valid for 4 hours.

## Overview

When a bot completes recording a meeting, it generates several artifacts that you can access:

- **Video**: MP4 video recording (when video recording is enabled)
- **Audio**: FLAC audio recording (always generated)
- **Transcription**: Standardized transcription with accurate timestamps
- **Raw Transcription**: Provider-specific transcription with advanced features
- **Diarization**: Speaker identification and timing data
- **Chat Messages**: JSON file containing all chat messages exchanged during the meeting

All artifacts are accessed via presigned URLs provided in bot details responses and webhook payloads.

## Video Artifact

The video artifact contains the complete video recording of the meeting.

**Format**: MP4 video file

**When Available**: Only when `recording_mode` is NOT `audio_only`

**Use Cases**:

- Providing users with raw video recording of meetings
- Video playback and review
- Integration with video analysis tools
- Archival purposes
- Creating video summaries or highlights

**Access**: Available via the `video` field in bot details and webhook payloads. Returns `null` if video recording was not enabled or if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

## Audio Artifact

The audio artifact contains the complete audio recording of the meeting.

**Format**: FLAC audio file

**When Available**: Always generated for every bot (regardless of recording mode)

**Use Cases**:

- Audio-only playback
- Integration with external transcription workflows
- Audio analysis and processing
- Backup audio source
- Creating audio-only versions of meetings

**Access**: Available via the `audio` field in bot details and webhook payloads. Returns `null` if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

## Transcription Artifact

The transcription artifact provides a standardized, processed transcription with accurate timestamps and speaker identification.

**Format**: JSON file

**Structure**:

```json
{
  "bot_id": "123e4567-e89b-12d3-a456-426614174000",
  "provider": "gladia",
  "result": {
    "utterances": [
      {
        "text": "Hello everyone, welcome to the meeting",
        "language": "en",
        "start": 0.5,
        "end": 2.1,
        "confidence": 0.95,
        "channel": 0,
        "words": [
          {
            "word": "Hello",
            "start": 0.5,
            "end": 0.8,
            "confidence": 0.98
          },
          {
            "word": "everyone",
            "start": 0.8,
            "end": 1.2,
            "confidence": 0.96
          }
        ],
        "speaker": "John Doe"
      }
    ],
    "languages": ["en"],
    "total_utterances": 150,
    "total_duration": 3600.5
  },
  "created_at": "2025-01-15T11:00:00Z"
}
```

**Utterance Fields**:

- `text`: The transcribed text for this utterance
- `language`: ISO 639-1 language code (e.g., "en", "es")
- `start`: Start time in seconds (floating point)
- `end`: End time in seconds (floating point)
- `confidence`: Confidence score (0.0 to 1.0)
- `channel`: Audio channel number
- `words`: Array of word-level timestamps
- `speaker`: Real speaker name

**Word Structure**:

- `word`: The word text
- `start`: Start time in seconds
- `end`: End time in seconds
- `confidence`: Confidence score (0.0 to 1.0)

**Key Features**:

- Speaker names are real names (not numeric IDs)
- All utterances sorted chronologically
- Accurate timestamps for the entire meeting
- Word-level timestamps for precise alignment

**Use Cases**:

- Standard transcript display with accurate timestamps
- Building transcript viewers/players
- Search and indexing
- Meeting summaries and analysis
- Creating subtitles or captions
- Speaker analytics and talk time analysis

**Access**: Available via the `transcription` field in bot details and webhook payloads. Returns `null` if transcription was not enabled or if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

## Raw Transcription Artifact

The raw transcription artifact contains the complete, unmodified response from the transcription provider. This includes all provider-specific features and metadata.

**Format**: JSON file

**Structure**: Varies by transcription provider

**Important Notes**:

- Structure varies by provider
- Timestamps may not be accurate due to internal chunking processes
- Speaker IDs are numeric (not real names)
- Contains provider-specific features (summarization, LLM responses, etc.)

**Use Cases**:

- Accessing provider-specific features (summarization, LLM prompts, etc.)
- Custom transcription processing workflows
- Accessing full transcript text without time-matched utterances
- Integration with provider-specific APIs
- Accessing advanced features like translations, sentiment analysis, and named entity recognition

**Limitations**:

- NOT suitable for transcript display (use `transcription` artifact instead)
- Timestamps may not be accurate
- Speaker IDs are numeric, not names

**Access**: Available via the `raw_transcription` field in bot details and webhook payloads. Returns `null` if transcription was not enabled or if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

### Provider-Specific Structures

#### Gladia

The Gladia raw transcription combines all audio chunk transcriptions into a single file:

```json
{
  "bot_id": "123e4567-e89b-12d3-a456-426614174000",
  "transcriptions": [
    {
      "metadata": {
        "audio_duration": 1800.5,
        "number_of_distinct_channels": 1,
        "billing_time": 1800.5,
        "transcription_time": 22.1
      },
      "transcription": {
        "full_transcript": "Hello everyone, welcome to the meeting...",
        "languages": ["en"],
        "utterances": [
          {
            "start": 0.5,
            "end": 2.1,
            "confidence": 0.95,
            "channel": 0,
            "speaker": 0,
            "words": [
              {
                "word": "Hello",
                "start": 0.5,
                "end": 0.8,
                "confidence": 0.98
              }
            ],
            "text": "Hello everyone",
            "language": "en"
          }
        ]
      },
      "summarization": {
        "summary": "Meeting discussed Q4 goals and team alignment..."
      },
      "translation": {
        "es": {
          "utterances": [...]
        }
      },
      "audio_to_llm": {
        "response": "The meeting covered..."
      }
    },
    {
      "metadata": {
        "audio_duration": 1800.0,
        "number_of_distinct_channels": 1,
        "billing_time": 1800.0,
        "transcription_time": 23.0
      },
      "transcription": {
        "full_transcript": "Let's continue with the next topic...",
        "languages": ["en"],
        "utterances": [...]
      }
    }
  ],
  "created_at": "2025-01-15T11:00:00Z"
}
```

**Structure**:

- `bot_id`: The bot UUID
- `transcriptions`: Array of transcription payloads, one per audio chunk
- `created_at`: ISO 8601 timestamp when the combined transcription was created

Each element in the `transcriptions` array contains the Gladia transcription payload structure with:

**Additional Fields** (based on custom parameters):

- `summarization`: AI-generated meeting summary
- `translation`: Translated transcriptions by target language
- `sentiment_analysis`: Sentiment scores for utterances
- `named_entity_recognition`: Extracted entities (names, organizations, locations)
- `audio_to_llm`: LLM prompt responses
- `moderation`: Content moderation results
- `chapterization`: Automatic meeting chapters
- And more based on your configuration

**Reference**: For complete documentation on Gladia's response structure and all available fields, see the [Gladia API Documentation](https://docs.gladia.io/api-reference/v2/pre-recorded/callback/success).

#### Additional Providers

Meeting BaaS also supports Deepgram, AssemblyAI, Speechmatics, and Soniox (plus ElevenLabs for real-time streaming). When you use a non-Gladia provider, the raw transcription artifact mirrors that provider's native response structure. Refer to the selected provider's documentation for the exact shape of its output.

## Diarization Artifact

The diarization artifact contains speaker identification and timing information, useful for custom transcription workflows.

**Format**: JSONL file

**Structure** (Zoom example):

```jsonl
{"speaker": "John Doe", "start_time": 0.5, "end_time": 5.2, "user_id": 123, "lang": "en"}
{"speaker": "Jane Smith", "start_time": 5.3, "end_time": 10.1, "user_id": 456, "lang": "en"}
```

**Structure** (Google Meet/Teams example):

```jsonl
{"speaker": "John Doe", "start_time": 0.5, "end_time": 5.2, "user_id": 1}
{"speaker": "Jane Smith", "start_time": 5.3, "end_time": 10.1, "user_id": 2}
```

**Fields**:

- `speaker`: Real speaker name
- `start_time`: Start time in seconds
- `end_time`: End time in seconds
- `user_id`: Platform or Assigned user ID - (Zoom and Google Meet only, optional)
- `lang`: Language code (Zoom only, optional)

**Use Cases**:

- Custom transcription workflows
- Speaker identification and analysis
- Building custom transcript processing
- Integration with external diarization tools
- Maintaining speaker-to-transcript relationships
- Talk time analysis per speaker

**Access**: Available via the `diarization` field in bot details and webhook payloads. Returns `null` if diarization data is not available or if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

**Platform Differences**:

- **Zoom**: Includes `user_id` (platform user ID) and optional `lang` fields in each segment
- **Google Meet/Teams**: Includes `user_id` (assigned user ID) when available. The assigned ID attempts to remain consistent even if a participant rejoins the meeting.

## Chat Messages Artifact

The chat messages artifact contains all chat messages exchanged during the meeting, including messages from participants and messages sent by the bot via the [send chat message](/api-v2/reference/bots/sendChatMessage) endpoint.

**Format**: JSON file

**When Available**: Only when chat messages were exchanged during the meeting. If no messages were sent or received, this artifact will not be generated.

**Structure**:

```json
[
  {
    "message_id": "spaces/XxM_aNTpzGkB/messages/1773539019302815",
    "sender_name": "John Doe",
    "sender_id": 2,
    "text": "Hi everyone!",
    "timestamp": "2025-01-15T10:30:15.359Z"
  },
  {
    "message_id": "71149604-eb75-433c-91bc-6a3c02defa94",
    "sender_name": "Meeting Bot",
    "sender_id": 1,
    "text": "Hello! How can I help?",
    "timestamp": "2025-01-15T10:30:28.456Z"
  }
]
```

**Fields**:

- `message_id`: Unique identifier for the message (format varies by platform)
- `sender_name`: Display name of the message sender
- `sender_id`: Participant ID of the sender. For Google Meet, this is the assigned sequential ID. For Zoom, this is the SDK user ID. May be `null` for Teams or if the sender could not be resolved to a participant.
- `text`: Text content of the message (HTML tags stripped for Teams messages)
- `timestamp`: ISO 8601 timestamp of when the message was sent or received

**Note on timestamps**: The `timestamp` field in the artifact represents when the message was sent or received in the meeting. This differs from the `sent_at` field in the `bot.chat_message` webhook, which represents when the webhook was dispatched by the server.

**Real-Time Events**: In addition to the artifact, each chat message triggers a `bot.chat_message` webhook event in real-time as messages are received during the meeting. The artifact provides a complete record of all messages for post-meeting access.

**Use Cases**:

- Post-meeting review of chat discussions
- Capturing action items and links shared in chat
- Audit trail of meeting communications
- Integration with note-taking and project management tools
- Correlating chat messages with transcript timestamps

**Access**: Available via the `chat_messages` field in bot details and webhook payloads. Returns `null` if no chat messages were exchanged or if the bot's data has been deleted.

**Signed URL**: Valid for 4 hours

**Platform Differences**:

- **Google Meet**: `sender_id` is an auto-assigned sequential participant ID (same as in diarization). Since Google Meet does not provide native participant IDs, these are generated internally and may be `null` in some cases.
- **Microsoft Teams**: `sender_id` is always `null` (Teams does not provide a participant ID mapping for chat senders). Sender names are resolved from the platform's display name field.
- **Zoom**: `sender_id` is the Zoom SDK user ID (numeric, e.g., `16778240`). Both received messages and bot-sent messages include the SDK user ID.

## Additional Response Fields

### Transcription IDs

**Type**: `string[] | null`

**Description**: Array of transcription job IDs from the transcription provider

**Use Cases**:

- BYOK (Bring Your Own Key) users maintaining relationships with transcription providers
- Accessing provider-specific endpoints using these IDs
- Tracking transcription jobs across provider APIs
- Debugging and support
- Correlating transcription errors with specific provider jobs

**Example**:

```json
{
  "transcription_ids": ["gladia-job-12345", "gladia-job-12346"],
  "transcription_provider": "gladia"
}
```

**Access**: Available via the `transcription_ids` field in bot details and webhook payloads. Returns `null` if transcription was not enabled.

### Participants Array

**Type**: `Array<{name: string, id: number | null, display_name?: string, profile_picture?: string}>`

**Description**: List of all participants who joined the meeting

**Structure**:

```json
{
  "participants": [
    {
      "name": "John Doe",
      "id": 1,
      "display_name": "John",
      "profile_picture": "https://lh3.googleusercontent.com/..."
    },
    {
      "name": "Jane Smith",
      "id": 2
    }
  ]
}
```

**Fields**:

- `name`: Participant full name
- `id`: Platform or assigned user ID (null if unavailable)
- `display_name`: Display name shown in UI (optional, only present if different from `name`)
- `profile_picture`: Profile picture URL (optional, only present when available)

**Use Cases**:

- Participant tracking and analytics
- Meeting attendance reports
- Integration with CRM/HR systems
- Building participant lists for meeting summaries

**Access**: Available via the `participants` field in bot details and webhook payloads.

### Speakers Array

**Type**: `Array<{name: string, id: number | null, display_name?: string, profile_picture?: string}>`

**Description**: List of speakers identified in the meeting (subset of participants who spoke)

**Structure**: Same as participants array

**Fields**:

- `name`: Speaker full name
- `id`: Platform or assigned user ID (null if unavailable)
- `display_name`: Display name shown in UI (optional, only present if different from `name`)
- `profile_picture`: Profile picture URL (optional, only present when available)

**Use Cases**:

- Speaker analytics
- Talk time analysis
- Identifying active participants
- Building speaker-focused meeting summaries

**Access**: Available via the `speakers` field in bot details and webhook payloads.

## Artifact Access

All artifacts are accessed via presigned URLs that are valid for 4 hours from the time they are generated.

**Where to Find Artifacts**:

- `GET /v2/bots/{bot_id}` response - All artifact URLs in the response
- `bot.completed` webhook payload - All artifact URLs when bot completes
- Bot callbacks - Same URLs as webhook payloads

**Important Notes**:

- URLs expire after 4 hours - download artifacts promptly
- If `artifacts_deleted: true`, all artifact URLs will be `null`
- Artifacts are stored securely with data retention tags
- Download and store artifacts in your own storage for long-term access

## Data Retention and Security

With security built into every aspect of v2, data retention is as well. This approach severely limits data exposure by automatically removing artifacts after a specified retention period.

### Retention by Plan

Data retention periods vary by your API plan:

- **Pay-as-you-go**: 3 days
- **Pro**: 7 days
- **Scale**: 14 days
- **Enterprise**: 30 days

### Automatic Deletion

A background job automatically deletes artifacts that have exceeded the retention period based on your plan. This ensures data is not stored longer than necessary and minimizes security exposure.

### Manual Deletion

We recommend users take ownership of their data by using the `DELETE /v2/bots/{bot_id}/delete-data` endpoint to manually delete artifacts once they've been saved at your end.

**What Gets Deleted**:

- All artifacts from S3 (video, audio, transcription, diarization, chat messages, screenshots)
- Optionally deletes transcription data from the transcription provider (default: `true`)
- Sets `artifacts_deleted: true` flag
- Ensures complete data scrubbing from our system

**Transcription Provider Deletion**: When using the delete endpoint with `delete_from_provider=true` (default), we also delete the transcription data from the transcription provider's servers (e.g., Gladia). This ensures complete data removal across all systems.

### Extended Retention

If you have a specific reason for needing data retained longer than your plan's default retention period, please [contact our support team](https://dashboard.meetingbaas.com/support-center) and we'll discuss how we can best support your needs.

## Platform-Specific Notes

### Zoom

- JSONL diarization format
- User ID mapping in diarization data
- Multi-speaker support with channel-based audio

### Google Meet

- JSONL diarization format (same as Zoom)
- Network-based speaker detection for improved accuracy
- Diarization segments include `speaker`, `start_time`, `end_time`, and `user_id` (assigned user ID)
- Single audio file processing
- **Diarization Accuracy**: 
  - Uses network-based detection which provides more accurate speaker identification
  - May have slight inaccuracies in timestamp alignment (typically less than 1 second)
  - Our system uses a statistical analysis approach to improve accuracy:
    - Matches transcription utterances to diarization segments using a ±1 second time window
    - Samples 30% of utterances (minimum 50, maximum 200 samples per speaker) for statistical significance
    - Uses frequency-based matching: the speaker with the highest match count within the time window is selected
    - Calculates confidence scores based on match frequency
    - This approach compensates for any timing discrepancies by finding the most likely speaker match statistically
  - For the most accurate timestamps, use the `transcription` artifact (output transcription) which applies timestamp offsets to account for chunk boundaries and provides accurate timing across the entire meeting

### Microsoft Teams

- JSONL diarization format (same as Zoom)
- UI-based speaker detection
- Diarization segments only include `speaker`, `start_time`, and `end_time` (no `user_id` or `lang`)
- Single audio file processing

## Best Practices

1. **Download Promptly**: Presigned URLs expire after 4 hours - download artifacts as soon as they're available
2. **Store Long-Term**: If you need artifacts long-term, download and store them in your own storage
3. **Use Webhooks**: Set up webhooks to receive artifact URLs automatically when bots complete
4. **Delete When Done**: Use the delete endpoint to remove data when you no longer need it
5. **Use Appropriate Artifacts**: Use `transcription` for display, `raw_transcription` for advanced features
6. **Track Transcription IDs**: For BYOK users, use `transcription_ids` to correlate with provider jobs

## Examples

### Accessing Artifacts from Bot Details

```bash
curl -X GET "https://api.meetingbaas.com/v2/bots/BOT-ID" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Response**:

```json
{
  "success": true,
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "status": "completed",
    "video": "https://s3.amazonaws.com/.../video.mp4",
    "audio": "https://s3.amazonaws.com/.../output.flac",
    "transcription": "https://s3.amazonaws.com/.../output_transcription.json",
    "raw_transcription": "https://s3.amazonaws.com/.../raw_transcription.json",
    "diarization": "https://s3.amazonaws.com/.../diarization.jsonl",
    "chat_messages": "https://s3.amazonaws.com/.../chat_messages.json",
    "participants": [
      { "name": "John Doe", "id": 1, "display_name": "John", "profile_picture": "https://lh3.googleusercontent.com/..." },
      { "name": "Jane Smith", "id": 2 }
    ],
    "speakers": [
      { "name": "John Doe", "id": 1, "display_name": "John", "profile_picture": "https://lh3.googleusercontent.com/..." },
      { "name": "Jane Smith", "id": 2 }
    ],
    "transcription_ids": ["gladia-job-12345"],
    "transcription_provider": "gladia"
  }
}
```

### Accessing Artifacts from Webhook

When a bot completes, you'll receive a webhook with all artifact URLs:

```json
{
  "event": "bot.completed",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "video": "https://s3.amazonaws.com/.../video.mp4",
    "audio": "https://s3.amazonaws.com/.../output.flac",
    "transcription": "https://s3.amazonaws.com/.../output_transcription.json",
    "raw_transcription": "https://s3.amazonaws.com/.../raw_transcription.json",
    "diarization": "https://s3.amazonaws.com/.../diarization.jsonl",
    "chat_messages": "https://s3.amazonaws.com/.../chat_messages.json",
    "transcription_ids": ["gladia-job-12345"],
    "transcription_provider": "gladia"
  }
}
```

## Frequently Asked Questions

<Accordions>
  <Accordion title="How does Meeting BaaS create transcript chunks?">
    Meeting BaaS uses different chunking strategies depending on the meeting platform:

    **Zoom Bot:**

    - Creates **speaker-based chunks** in real-time as audio is received from the Zoom SDK
    - Each chunk is associated with a specific `user_id` (speaker)
    - Chunks are created automatically based on SDK audio events (approximately every 5-6 minutes per speaker)
    - Minimum chunk size: 100KB (smaller chunks are skipped)
    - Each chunk maintains speaker identity throughout, enabling perfect diarization

    **Google Meet/Teams Bot:**

    - Creates **time-based chunks** after the meeting recording is complete
    - The entire meeting audio is first recorded, then split into chunks using FFmpeg
    - Maximum chunk duration: 2 hours (7,200 seconds) per chunk
    - Chunks are created sequentially based on time intervals, not speaker identity
    - This approach allows processing of very long meetings while respecting transcription provider limits

    The chunking strategy ensures optimal transcription quality while managing file sizes and processing time efficiently.

  </Accordion>

  <Accordion title="How accurate are the diarization timestamps in the diarization file?">
    Diarization timestamp accuracy varies by platform:

    **Zoom:**

    - **Highly accurate** - Uses Zoom's native diarization with perfect speaker-to-user mapping
    - Timestamps are precise and directly tied to Zoom's audio stream
    - Each segment includes `user_id` for reliable speaker identification

    **Google Meet:**

    - Uses network-based speaker detection for improved accuracy
    - May have slight inaccuracies in timestamp alignment (typically less than 1 second)
    - See the [Google Meet section](#google-meet) above for detailed information about our statistical analysis approach

    **Microsoft Teams:**

    - **May have slight inaccuracies** - Uses UI-based speaker detection which can introduce latency
    - UI diarization relies on visual indicators (speaker highlighting) which may lag behind actual speech by 1-2 seconds

    For the most accurate timestamps, use the `transcription` artifact (output transcription) which applies timestamp offsets to account for chunk boundaries and provides accurate timing across the entire meeting.

  </Accordion>

  <Accordion title="How does Google Meet maintain consistent user_id across rejoins?">
    Google Meet uses a stable identifier system to assign `user_id` values that remain consistent even when participants rejoin:

    - **Identification Method**: Creates a unique hash based on the participant's profile picture URL (preferred) or full name
    - **Consistency**: The `user_id` will remain the same as long as:
      - The participant's profile picture URL doesn't change between rejoins (highly unlikely)
      - Or, if no profile picture is available, the participant's name remains unchanged
    - **Why This Works**: Profile picture URLs are unique per Google account and rarely change, making them a stable identifier. If a profile picture isn't available, the full name serves as a fallback identifier.

    This approach ensures that the same participant receives the same `user_id` throughout the meeting, even if they temporarily leave and rejoin, making it easier to track speaker continuity in your analysis.

  </Accordion>

<Accordion title="How long are signed URLs valid?">
  All artifact signed URLs are valid for **4 hours** from the time they are
  generated. After 4 hours, the URLs expire and you'll need to fetch new URLs
  from the bot details endpoint or webhook.
</Accordion>

<Accordion title="What happens if I don't download artifacts before they expire?">
  If a signed URL expires, you can retrieve new signed URLs by calling `GET
  /v2/bots/{bot_id}`. The endpoint will generate fresh signed URLs that are
  valid for another 4 hours. However, if the artifacts have been deleted (either
  manually or after the retention period), the URLs will return `null`.
</Accordion>

  <Accordion title="What's the difference between transcription and raw_transcription?">
    - **`transcription`** (output transcription): A standardized, processed transcription with accurate timestamps, real speaker names, and word-level timestamps. This is the recommended artifact for displaying transcripts to users.

    - **`raw_transcription`**: The complete, unmodified response from the transcription provider. Contains provider-specific features (summarization, LLM responses, translations, etc.) but timestamps may not be accurate due to chunking, and speaker IDs are numeric rather than names.

    Use `transcription` for display purposes and `raw_transcription` when you need access to provider-specific advanced features.

  </Accordion>

  <Accordion title="Why are some artifact URLs null?">
    Artifact URLs can be `null` for several reasons:

    - **Video**: `null` when `recording_mode` is `audio_only` or if the artifact has been deleted
    - **Transcription/Raw Transcription**: `null` when transcription was not enabled or if artifacts have been deleted
    - **Diarization**: `null` when diarization data is not available or has been deleted
    - **Chat Messages**: `null` when no chat messages were exchanged during the meeting or if artifacts have been deleted
    - **All artifacts**: `null` when `artifacts_deleted: true` (data has been manually deleted or exceeded retention period)

  </Accordion>

  <Accordion title="How do I know when artifacts are ready?">
    Artifacts are ready when the bot status is `completed`. You can:

    1. **Poll the bot details endpoint**: `GET /v2/bots/{bot_id}` - Check the `status` field
    2. **Use webhooks**: Set up a `bot.completed` webhook to receive artifact URLs automatically when the bot finishes
    3. **Check artifact URLs**: When `status: "completed"`, all available artifact URLs will be populated (non-null)

  </Accordion>

<Accordion title="Can I regenerate signed URLs after they expire?">
  Yes! Simply call `GET /v2/bots/{bot_id}` again to get fresh signed URLs. As
  long as the artifacts haven't been deleted, you'll receive new 4-hour valid
  URLs.
</Accordion>

  <Accordion title="What happens to artifacts after the retention period?">
    Artifacts are automatically deleted by a background job after your plan's retention period expires:

    - **Pay-as-you-go**: 3 days
    - **Pro**: 7 days
    - **Scale**: 14 days
    - **Enterprise**: 30 days

    After deletion, all artifact URLs will return `null` and `artifacts_deleted` will be `true`. We recommend downloading and storing artifacts in your own storage if you need long-term access.

  </Accordion>
</Accordions>

## Next Steps

- Learn about [Getting the Data](/docs/api-v2/getting-started/getting-the-data) to access artifacts
- Set up [Webhooks](/docs/api-v2/webhooks) to receive artifact URLs automatically
- Explore [Transcription](/docs/api-v2/transcription) features and custom parameters
- Check the [API Reference](/docs/api-v2/reference) for complete endpoint documentation


---

## Authenticated Bots

Send bots that sign in as a real Google Workspace or Microsoft 365 user before joining, so they can enter sign-in-restricted meetings and bypass the waiting room

### Source: ./content/docs/api-v2/authenticated-bots/index.mdx


# Authenticated Bots

By default, Meeting BaaS bots join as **anonymous guests**. That's fine for open meetings, but it falls short when a meeting is **restricted to signed-in users**, restricted to the host's organization, or sends guests to a **waiting room / lobby**.

Authenticated bots solve this. Each bot signs in as a **real user** from an identity you control — a Google Workspace account for Google Meet, or a Microsoft 365 account for Microsoft Teams — before it joins the call. To the meeting, the bot looks like any other signed-in participant.

<Callout type="info">
Authentication is configured **per platform** and passed per bot through a platform-specific config object (`meet_config`, `teams_config`, `zoom_config`). Leave all of them `null` for anonymous joins.
</Callout>

## Choose your platform

<Cards>
  <Card title="Microsoft Teams Authentication" href="/docs/api-v2/authenticated-bots/teams">
    Sign in as a Microsoft 365 user with **stored credentials** (email + password). No SAML, no certificates — just an MFA-free account you provision.
  </Card>
  <Card title="Google Meet Authentication" href="/docs/api-v2/authenticated-bots/meet">
    Sign in as a Google Workspace user via **SAML SSO**. Meeting BaaS acts as the SAML IdP; you configure a Legacy SSO profile in the Google Admin Console.
  </Card>
  <Card title="Zoom Integration" href="/docs/api-v2/authenticated-bots/zoom">
    Authenticate Zoom bots with a stored Zoom credential and OBF/ZAK tokens via `zoom_config`.
  </Card>
</Cards>

## How the platforms compare

| | Microsoft Teams | Google Meet | Zoom |
|---|---|---|---|
| Config object | `teams_config` | `meet_config` | `zoom_config` |
| Sign-in mechanism | Username + password on `login.microsoftonline.com` | SAML SSO (Meeting BaaS is the IdP) | Stored Zoom credential + OBF/ZAK tokens |
| Parent resource | Teams Workspace (M365 domain, no keypair) | Meet Workspace (domain + SAML keypair) | Zoom credential |
| Per-user identity | Teams Login (`email` + `password`) | Meet Login (`email`) | — |
| One-time infra setup | Provision an **MFA-free** M365 account; no IdP/cert setup | Configure a Legacy SSO profile in Google Admin Console; upload the signing certificate | Store the Zoom credential |
| Round-robin pools | `email_group` | `email_group` | — |

## Shared concepts

Both Microsoft Teams and Google Meet authentication share the same operational model:

- **Workspaces group logins.** A workspace is the parent resource for one domain; logins are the individual user identities bots sign in as. Many logins can share one workspace.
- **Round-robin pools.** Group logins with an `email_group` and dispatch bots against that group — the least-loaded active login is assigned automatically. Capacity scales linearly with the number of active logins.
- **Fallback.** `fallback: "fail"` (default) fails bot creation when no slot is available; `fallback: "anonymous"` silently joins as a guest instead.
- **Health states.** Workspaces and logins carry a `state` (`active` / `invalid`). The system auto-disables a resource after a failure and records `last_error_message`; re-enable it with a `PATCH` after fixing the cause.
- **Secrets are write-only.** SAML private keys (Meet) and account passwords (Teams) are encrypted at rest with **AES-256-GCM** and are **never returned** in any API response.

## Related resources

- [Google Meet Authentication](/docs/api-v2/authenticated-bots/meet) — SAML SSO setup and usage
- [Microsoft Teams Authentication](/docs/api-v2/authenticated-bots/teams) — credential setup and usage
- [Alerts](/docs/api-v2/alerts) — monitor login-pool utilization and saturation
- [Error Codes](/docs/api-v2/error-codes) — `MEET_LOGIN_*` and `TEAMS_LOGIN_*` failure reasons


---

## Google Meet Authentication

Send authenticated Google Meet bots that sign in as Google Workspace users via SAML SSO, bypass the waiting room, and join sign-in-restricted meetings

### Source: ./content/docs/api-v2/authenticated-bots/meet/index.mdx


# Authenticated Google Meet Bots

By default, Meeting BaaS bots join Google Meet as anonymous guests. That works for open meetings, but it falls short when a meeting is **restricted to signed-in users**, restricted to a host's organization, or configured to send guests to a waiting room.

Authenticated Meet bots solve this. Each bot signs in as a real **Google Workspace user** from a domain you control, using **SAML SSO**, before it joins the call. To Meet, the bot looks like any other signed-in participant.

<Callout type="info">
This feature is Google Meet–only. For Zoom authentication, see [Zoom Integration](/docs/api-v2/authenticated-bots/zoom). For Microsoft Teams, see [Microsoft Teams Authentication](/docs/api-v2/authenticated-bots/teams). Leave `meet_config` `null` for anonymous Meet joins.
</Callout>

## Why authenticate

| Scenario | Anonymous bot | Authenticated bot |
|----------|---------------|-------------------|
| Open meeting, anyone with link | ✅ Joins | ✅ Joins |
| "Only people in the organization can join" | ❌ `MEET_LOGIN_REQUIRED` | ✅ Joins as a Workspace user |
| Guests sent to a waiting room | ⏳ Waits for admit | ✅ Bypasses via verified queue (with `email_group`) |
| Calendar-invited participants auto-admitted | ❌ Not invited | ✅ Invite the Google Group, land in the verified queue |

## How it works

Authentication is built on three resources. You configure the first two once, then reference them per bot.

<Steps>
<Step>
**Meet Workspace** — the parent resource representing one Google Workspace's SAML SSO configuration. It holds the SAML signing certificate and private key shared by every login under it. You create one per Google Workspace domain. See [Setup](/docs/api-v2/authenticated-bots/meet/setup).
</Step>
<Step>
**Meet Logins** — one per Google Workspace user the bots sign in as. Many logins can share a single workspace. Logins can be grouped into round-robin pools by `email_group`.
</Step>
<Step>
**`meet_config` on the bot** — when you create a bot, you tell it which login (or pool) to use. The dispatcher signs the bot in via SAML SSO using the workspace's keypair, then joins the meeting.
</Step>
</Steps>

```text
Meet Workspace (domain + SAML cert/key)
        │
        ├── Meet Login  bot1@bots.acme.com   ┐
        ├── Meet Login  bot2@bots.acme.com   ├─ email_group: bots@bots.acme.com (round-robin pool)
        └── Meet Login  bot3@bots.acme.com   ┘
                                │
        POST /v2/bots  { meet_config: { email_group: "bots@bots.acme.com" } }
                                │
                 least-loaded active login is assigned → bot signs in → joins Meet
```

## The `meet_config` object

All Meet authentication options are passed in a single `meet_config` object on `POST /v2/bots`:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://meet.google.com/abc-defg-hij",
  "meet_config": {
    "email_group": "bots@bots.acme.com",
    "fallback": "fail"
  }
}
```

| Parameter | Description |
|-----------|-------------|
| `email_group` | Round-robin pool selector. The bot is assigned the **least-loaded active login** in this pool. Preferred for most use cases — **takes priority over `credential_id`**. Pass `""` to round-robin across all of the team's active logins. |
| `credential_id` | Pin one specific login (UUID) for this bot. |
| `fallback` | What to do when no login slot is available: `fail` (default) fails bot creation with `MEET_LOGIN_UNAVAILABLE`; `anonymous` silently falls back to an anonymous join. |

Leave `meet_config` `null` for anonymous Meet joins, Zoom, or Microsoft Teams.

## Key concepts

### The verified queue and the waiting room

When you put a login's `email_group` (a Google Group address) on the **calendar invite** for a meeting, the assigned bot lands in Meet's **verified queue** and bypasses the waiting room — it is treated as an invited participant. This is the recommended pattern for unattended recording. Without an invite, an authenticated bot still benefits from being a signed-in organizational user, but may still hit the host's admission rules.

### Round-robin pools and concurrency

Each login supports up to **20 concurrent SSO sessions**. When you dispatch bots with an `email_group`, the assigner picks the least-loaded active login and skips any login at capacity. If every login in a pool is saturated, bot creation fails with `MEET_LOGIN_UNAVAILABLE` (or falls back to anonymous, per your `fallback` setting). Create more logins to raise the ceiling, and configure a [**Meet Login Utilization** alert](/docs/api-v2/alerts#meet-login-alerts) to stay ahead of saturation (the [utilization endpoint](/docs/api-v2/authenticated-bots/meet/sending-authenticated-bots#monitoring-pool-utilization) gives an on-demand view).

### States

Both workspaces and logins track health with a `state` field:

- **`active`** — healthy and usable.
- **`invalid`** — the system auto-disabled the resource after a failure (a SAML rejection for workspaces; a bot login failure such as a suspended user, or a bot account that never completed its first-time interactive "Welcome to Workspace" login). Re-enable manually via `PATCH` after fixing the underlying issue.

When a resource flips to `invalid`, `last_error_message` and `last_error_at` explain why.

### Security

The SAML certificate and private key are encrypted at rest using **AES-256-GCM**. The `private_key_pem` is **never returned** in any API response — not on create, and not on subsequent reads. If you lose it, rotate the keypair via `PATCH /v2/meet-workspaces/{workspace_id}`.

## Pages in this section

<Cards>
  <Card title="Setup" href="/docs/api-v2/authenticated-bots/meet/setup">
    Create a meet workspace, configure the Legacy SSO profile, create the bot accounts and complete their welcome flow, then assign the profile and add logins.
  </Card>
  <Card title="Sending Authenticated Bots" href="/docs/api-v2/authenticated-bots/meet/sending-authenticated-bots">
    Use `meet_config` to send authenticated bots, manage pools, configure fallback, and monitor utilization.
  </Card>
</Cards>

## FAQ

<Accordions type="single">

<Accordion title="Do I need authenticated bots for every Google Meet?">
No. Anonymous bots join open meetings fine. Use authenticated bots only when a meeting is **restricted to signed-in or in-organization users**, or when you need to **bypass the waiting room**. Leave `meet_config` `null` for everything else.
</Accordion>

<Accordion title="Can I use my company's main Google Workspace domain?">
Yes — you don't need a separate domain. The rule is that the **Legacy SSO profile must be scoped to a bot-only group or organizational unit**, never applied to your real users (assigning it org-wide would redirect everyone through the bot IdP). Put your bot accounts in a dedicated group/OU and assign the SSO profile to only that scope. A dedicated subdomain like `bots.acme.com` is one clean way to keep bots isolated, but it's optional. See [Setup](/docs/api-v2/authenticated-bots/meet/setup).
</Accordion>

<Accordion title="How many bots can join at once?">
Each meet login supports up to **20 concurrent SSO sessions**, and capacity scales linearly with the number of active logins in a pool. To raise the ceiling, add more logins. Configure a [Meet Login Utilization alert](/docs/api-v2/alerts#meet-login-alerts) so you're warned before you saturate.
</Accordion>

<Accordion title="How do I get bots past the waiting room?">
Put the login's `email_group` (a Google Group) on the meeting's **calendar invite**, and dispatch the bot with that same `email_group`. The bot is then treated as an invited participant and lands in Meet's **verified queue** instead of the waiting room.
</Accordion>

<Accordion title="When should I use credential_id vs email_group?">
Use `email_group` for round-robin load balancing across a pool (recommended — it takes priority when both are set). Use `credential_id` when you need a specific, fixed login for a bot.
</Accordion>

<Accordion title="What happens if the whole pool is busy?">
Bot creation returns `MEET_LOGIN_UNAVAILABLE` when `meet_config.fallback` is `fail` (the default), or the bot silently joins anonymously when `fallback` is `anonymous`. Add logins or set the fallback based on whether an authenticated identity is mandatory.
</Accordion>

<Accordion title="A workspace or login flipped to invalid — what do I do?">
The system auto-disables a resource after a failure (a SAML rejection for workspaces; a bot login failure for logins). Check `last_error_message`, fix the cause (re-upload a matching cert, complete a bot account's first-time interactive "Welcome to Workspace" login, un-suspend the account), then re-enable it with a `PATCH`.
</Accordion>

<Accordion title="I can't sign in to a bot account to finish its welcome flow">
Every new Google Workspace account has to be signed into once, interactively, to complete the **"Welcome to Workspace"** first-run flow — and that has to happen **before** the Legacy SSO profile is assigned to it. Once the profile applies, Google redirects the account's sign-in to Meeting BaaS and its password stops working, so the flow can't be completed by hand. If you're stuck, move the account out of the SSO scope (or set that scope's **Select SSO profile** back to **None**), complete the welcome flow, then re-assign the profile. See [Setup, Step 3](/docs/api-v2/authenticated-bots/meet/setup#step-3--create-the-bot-accounts-and-complete-the-welcome-flow).
</Accordion>

<Accordion title="Can I retrieve the private key later?">
No. `private_key_pem` is encrypted at rest and **never returned** in any response. If you need a new key, rotate the keypair via `PATCH /v2/meet-workspaces/{workspace_id}` and upload the new certificate to Google at the same time.
</Accordion>

<Accordion title="Does this work for Zoom or Microsoft Teams?">
No — `meet_config` is Google Meet only. For Zoom authentication, see [Zoom Integration](/docs/api-v2/authenticated-bots/zoom). For Microsoft Teams authentication, see [Microsoft Teams Authentication](/docs/api-v2/authenticated-bots/teams).
</Accordion>

</Accordions>

## Related resources

- [Meet Workspaces API](/docs/api-v2/reference/meet-workspaces/createMeetWorkspace) — manage SAML SSO configurations
- [Meet Logins API](/docs/api-v2/reference/meet-logins/createMeetLogin) — manage the Workspace user identities bots sign in as
- [Error Codes](/docs/api-v2/error-codes#google-meet-authentication-errors) — `MEET_LOGIN_*` failure reasons
- [Alerts](/docs/api-v2/alerts#meet-login-alerts) — monitor pool utilization and saturation


---

## Sending Authenticated Bots

Use meet_config to send authenticated Google Meet bots, manage round-robin pools, configure fallback behavior, and monitor login pool utilization

### Source: ./content/docs/api-v2/authenticated-bots/meet/sending-authenticated-bots.mdx


# Sending Authenticated Bots

Once you have at least one **active** meet workspace and login (see [Setup](/docs/api-v2/authenticated-bots/meet/setup)), add a `meet_config` object to your `POST /v2/bots` request to make the bot sign in before joining.

## Round-robin pool (recommended)

Assign the bot to the least-loaded active login in a pool by passing `email_group`. This spreads load across all logins sharing that group and is the right default for unattended recording at scale.

```bash
curl -X POST https://api.meetingbaas.com/v2/bots \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "bot_name": "Recording Bot",
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "meet_config": {
      "email_group": "bots@bots.acme.com",
      "fallback": "fail"
    }
  }'
```

To round-robin across **all** of your team's active logins without filtering by group, pass an empty string:

```json
{ "meet_config": { "email_group": "" } }
```

## Pin a specific login

Use `credential_id` to force the bot to use one particular login.

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://meet.google.com/abc-defg-hij",
  "meet_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

<Callout type="info">
If you set both `email_group` and `credential_id`, **`email_group` wins** — the pool selector takes priority. Use `credential_id` alone when you need a deterministic, fixed identity.
</Callout>

## Fallback behavior

`fallback` controls what happens when no login slot is available (the whole pool is saturated, or no matching active login exists):

| Value | Behavior |
|-------|----------|
| `fail` (default) | Bot creation fails immediately with `MEET_LOGIN_UNAVAILABLE`. Use this when an authenticated identity is mandatory. |
| `anonymous` | The bot silently falls back to an anonymous (non-authenticated) join. Use this when getting *a* bot in matters more than its identity. |

```json
{ "meet_config": { "email_group": "bots@bots.acme.com", "fallback": "anonymous" } }
```

## Landing in the verified queue

Signing in is only half the story for restricted meetings. To **bypass the waiting room**, the bot's identity must be recognized as invited:

1. Put the login's `email_group` (the Google Group) on the meeting's **calendar invite**.
2. Dispatch the bot with that same `email_group`.

The assigned bot is then a member of an invited group and lands in Meet's **verified queue** instead of the waiting room. This is the recommended pattern for fully unattended recording.

## Concurrency and capacity

Each login supports up to **20 concurrent SSO sessions**. The dispatcher:

1. Filters to **active** logins matching your selector.
2. Picks the one with the lowest `active_session_count`.
3. Skips any login already at capacity.

If every candidate is saturated, the request fails with `MEET_LOGIN_UNAVAILABLE` (or falls back to anonymous). To raise the ceiling, **add more logins** to the pool — capacity scales linearly with the number of active logins.

## Monitoring pool utilization

### Configure a utilization alert first (recommended)

Don't wait until bots start failing. Set up a [**Meet Login Utilization** threshold alert](/docs/api-v2/alerts#meet-login-alerts) so you're notified automatically as your pool fills up — for example, alert when utilization reaches **70%**, giving you time to add logins before you hit the ceiling. Pair it with a [**Meet Login Unavailable** operational alert](/docs/api-v2/alerts#meet-login-alerts) so you also hear about it the moment a bot actually fails to get an authenticated slot (`MEET_LOGIN_UNAVAILABLE`).

Both are configured from the **Alerts** section of your dashboard. See [Alerts](/docs/api-v2/alerts#meet-login-alerts) for setup.

### Check utilization on demand

For an ad-hoc or programmatic view, call `GET /v2/meet-logins/utilization` to see live concurrency across your pool. It's cheap to poll and returns uncached, live counters.

```bash
curl https://api.meetingbaas.com/v2/meet-logins/utilization \
  -H "x-meeting-baas-api-key: $API_KEY"
```

```json
{
  "success": true,
  "data": {
    "logins_total": 5,
    "logins_active": 5,
    "logins_invalid": 0,
    "concurrent_sessions": 42,
    "concurrent_capacity": 100,
    "utilization_pct": 42,
    "by_email_group": [
      { "email_group": "bots@bots.acme.com", "logins": 5, "concurrent": 42, "capacity": 100 }
    ]
  }
}
```

| Field | Meaning |
|-------|---------|
| `logins_total` / `logins_active` / `logins_invalid` | Login counts for your team by state. |
| `concurrent_sessions` | Bots currently in flight using your auth pool (sum of `active_session_count` across active logins). |
| `concurrent_capacity` | `logins_active × 20` (the per-login session limit). |
| `utilization_pct` | `concurrent_sessions / concurrent_capacity`, as a percentage. |
| `by_email_group` | The same metrics broken down per pool. |

## Troubleshooting

| Error code | Meaning | What to do |
|------------|---------|------------|
| `MEET_LOGIN_UNAVAILABLE` | No login slot was available (pool saturated or no matching active login) and `fallback` was `fail`. | Add logins, lower concurrency, or set `fallback: "anonymous"`. Watch utilization. |
| `MEET_LOGIN_REQUIRED` | The meeting required a signed-in user but the bot could not authenticate. | Ensure `meet_config` is set and the selected login is `active`. |
| `MEET_LOGIN_FAILED_SAML_REJECTED` | Google rejected the SAML assertion. | Verify the certificate uploaded to Google Admin matches the workspace cert and the SSO profile is configured and assigned. The workspace auto-flips to `invalid`; re-enable after fixing. |
| `MEET_LOGIN_FAILED_TIMEOUT` | The SSO sign-in did not complete in time. | Confirm the user completed the first-time interactive "Welcome to Workspace" login (done before the SSO profile was assigned) and the account isn't suspended; retry. |

See [Error Codes](/docs/api-v2/error-codes#google-meet-authentication-errors) for the full list. These appear in the bot's `bot.failed` webhook and in the bot details `error_code` field.

## Related resources

- [Setup](/docs/api-v2/authenticated-bots/meet/setup) — one-time workspace and login configuration
- [Create a bot](/docs/api-v2/reference/bots/createBot) — full bot creation reference
- [Meet Logins utilization](/docs/api-v2/reference/meet-logins/getMeetLoginUtilization) — pool metrics endpoint


---

## Setup

Create a meet workspace, configure the Legacy SSO profile in Google Admin Console, create and sign in to the bot accounts, then assign the SSO profile and register meet logins

### Source: ./content/docs/api-v2/authenticated-bots/meet/setup.mdx


# Setting Up Google Meet Authentication

Authenticated Meet bots sign in to a Google Workspace **you control** via SAML SSO. Meeting BaaS acts as the SAML Identity Provider (IdP); your Google Workspace is the Service Provider. This guide walks through the one-time setup.

<Callout type="warn">
**Never route real users through the bot IdP.** The Legacy SSO profile you configure below redirects sign-in to Meeting BaaS, so it must apply **only** to your bot accounts — never to your human users. Scope it one of two ways:

- **Dedicated domain or subdomain (recommended):** Use a domain or subdomain you own that is reserved for bots — for example `bots.acme.com` — and configure SSO there.
- **Dedicated organizational unit or group:** If you keep bots on an existing domain, move the bot accounts into a separate organizational unit (or group) and assign the Legacy SSO profile to **only that OU/group**, leaving everyone else on normal sign-in.

Either way, the SSO profile must target the bot accounts exclusively.
</Callout>

## Prerequisites

- A Google Workspace with **super admin** access to the Admin Console.
- Bot accounts isolated from your human users — either on a dedicated domain/subdomain you own and have verified, or in a dedicated organizational unit/group.
- A Meeting BaaS v2 API key with full access.

## Overview

<Steps>
<Step>Create a **meet workspace** (holds the SAML certificate + key).</Step>
<Step>Upload the certificate and configure the **Legacy SSO profile** in Google Admin Console — without assigning it yet.</Step>
<Step>Create the **Google Workspace users** the bots will sign in as, and sign in to each one to complete the **"Welcome to Workspace"** flow.</Step>
<Step>**Assign** the Legacy SSO profile to the bot group/OU — only after those accounts have completed their welcome flow.</Step>
<Step>Register a **meet login** for each user.</Step>
</Steps>

## Step 1 — Create a meet workspace

A meet workspace is the parent resource for one Google Workspace domain. It stores the SAML signing keypair shared by every login attached to it.

You have two options for the keypair:

### Option A — Let the server generate the keypair (recommended)

Pass `generate_keypair: true`. The server creates a self-signed RSA-2048 keypair with 10-year validity.

```bash
curl -X POST https://api.meetingbaas.com/v2/meet-workspaces \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Production Workspace",
    "domain": "bots.acme.com",
    "generate_keypair": true
  }'
```

### Option B — Bring your own keypair

Provide `cert_pem` and `private_key_pem` together (mutually exclusive with `generate_keypair`).

```bash
curl -X POST https://api.meetingbaas.com/v2/meet-workspaces \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Production Workspace",
    "domain": "bots.acme.com",
    "cert_pem": "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----",
    "private_key_pem": "-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----"
  }'
```

Either way, the response includes the `workspace_id` and the `cert_pem` you'll upload to Google. **`private_key_pem` is never returned** — it is encrypted at rest and only retrievable by rotating the keypair.

```json
{
  "success": true,
  "data": {
    "workspace_id": "f0e1d2c3-b4a5-6789-0123-456789abcdef",
    "name": "Acme Production Workspace",
    "domain": "bots.acme.com",
    "cert_pem": "-----BEGIN CERTIFICATE-----\n...\n-----END CERTIFICATE-----",
    "state": "active",
    "created_at": "2026-06-15T10:00:00.000Z",
    "updated_at": "2026-06-15T10:00:00.000Z"
  }
}
```

<Callout type="info">
Each `domain` may exist at most once per team. Creating a second workspace for the same domain returns `409 Conflict`.
</Callout>

## Step 2 — Configure the Legacy SSO profile in Google Admin Console

This is the step that points your Google Workspace at Meeting BaaS as a SAML Identity Provider. You'll do it once per workspace, signed in to the [Google Admin Console](https://admin.google.com) as a **super admin**.

<Steps>

<Step>
### Open the third-party SSO settings

In the Admin Console left nav, go to **Security → Authentication → SSO with third party IdP**.

<ImageZoom
  src={'/assets/meet-sso/1-find-sso-setting.png'}
  alt="Google Admin Console: Security → Authentication → SSO with third party IdP"
  width={3028}
  height={1722}
  className="rounded-lg border"
/>

Under **Third-party SSO profiles**, open the **Legacy SSO Profile** (type `SAML` — it starts out *Disabled*).

<ImageZoom
  src={'/assets/meet-sso/2-open-legacy-profile.png'}
  alt="Third-party SSO profiles list with the Legacy SSO Profile (SAML)"
  width={3024}
  height={1126}
  className="rounded-lg border"
/>
</Step>

<Step>
### Enable the profile and enter the IdP details

On the **Legacy SSO profile** page, fill in the following and **Save**:

| Field | Value |
|-------|-------|
| Enable legacy SSO profile | ✅ Checked |
| Sign-in page URL | `https://api.meetingbaas.com/v2/meet-sso/sign-in` |
| Sign-out page URL | `https://api.meetingbaas.com/v2/meet-sso/sign-out` |
| Verification certificate | Upload the `cert_pem` from [Step 1](#step-1--create-a-meet-workspace) (use **Replace certificate** / **Or upload**) |
| Use a domain specific issuer | ✅ Checked |

<ImageZoom
  src={'/assets/meet-sso/3-configure-profile.png'}
  alt="Legacy SSO profile form: enabled, Meeting BaaS sign-in/sign-out URLs, certificate uploaded, domain-specific issuer enabled"
  width={3012}
  height={1721}
  className="rounded-lg border"
/>

<Callout type="info">
These `/v2/meet-sso/*` URLs are SAML endpoints that Google calls during sign-in — you configure them in Google, you never call them yourself. The certificate you upload here must always match the one stored on the workspace. If you [rotate the keypair](#rotating-the-keypair), upload the new certificate at the same time.
</Callout>
</Step>
</Steps>

<Callout type="warn">
**Do not assign the profile to your bot accounts yet.** As soon as the Legacy SSO profile covers an account, Google stops accepting its password and redirects sign-in to Meeting BaaS — which means you can no longer complete that account's first-run setup by hand. Create the bot accounts and finish their welcome flow first ([Step 3](#step-3--create-the-bot-accounts-and-complete-the-welcome-flow)), then come back and assign the profile in [Step 4](#step-4--assign-the-sso-profile-to-your-bot-group-or-ou-only).
</Callout>

## Step 3 — Create the bot accounts and complete the welcome flow

Do this **before** assigning the SSO profile in [Step 4](#step-4--assign-the-sso-profile-to-your-bot-group-or-ou-only). For **each** Google account the bots will sign in as:

1. Create the user in Google Admin Console (for example `bot1@bots.acme.com`) and note the temporary password.
2. **Sign in to that account yourself, in a browser, using that password**, and complete the entire **"Welcome to Workspace"** first-run flow — accept the terms, set a new password if prompted, and dismiss the onboarding screens until you land on a normal signed-in Google page. A freshly created account that has never been signed into interactively cannot be used programmatically: the meet login flips to `invalid` on first use.
3. Set the account language to **English (United States)** to ensure the sign-in and Meet UIs are in the expected state.

<Callout type="warn">
**Order matters.** Once the Legacy SSO profile is assigned to the account's group/OU, Google redirects its sign-in to Meeting BaaS and the account password no longer works — so the welcome flow can no longer be completed interactively. If you have already assigned the profile, temporarily move the account out of the SSO scope (or set that scope's **Select SSO profile** back to **None**), complete the welcome flow, then assign the profile again.
</Callout>

<Callout type="tip">
Create a **Google Group** (for example `bots@bots.acme.com`) and add the bot users as members. Putting this group on a calendar invite lets the assigned bot land in Meet's **verified queue** and bypass the waiting room. You'll reference this group as `email_group` in Step 5.
</Callout>

## Step 4 — Assign the SSO profile to your bot group (or OU) only

<Callout type="warn">
Only do this once **every** bot account from [Step 3](#step-3--create-the-bot-accounts-and-complete-the-welcome-flow) has been signed into and has completed its **"Welcome to Workspace"** flow. Assigning the profile first locks you out of the interactive sign-in needed to finish that flow.
</Callout>

Back in **Security → Authentication → SSO with third party IdP**, open **Manage SSO profile assignments**. Under **Groups**, pick the group that contains your bot accounts (for example `bots@bots.acme.com`) — or choose the bot **organizational unit**. A new scope starts with **Select SSO profile: None**.

<ImageZoom
  src={'/assets/meet-sso/4-assign-select-group.png'}
  alt="Manage SSO profile assignments: selecting the bots group as the scope"
  width={3020}
  height={1708}
  className="rounded-lg border"
/>

Set **Select SSO profile** to **Legacy SSO profile**, then click **Override** (or **Save**). This applies the bot IdP to that group/OU only and overrides the inherited organization setting.

<ImageZoom
  src={'/assets/meet-sso/5-assign-legacy-profile.png'}
  alt="Assigning the Legacy SSO profile to the bots group and clicking Override"
  width={3026}
  height={1722}
  className="rounded-lg border"
/>

<Callout type="warn">
Assign the profile to the bot group/OU **only**. Never assign it to a scope that contains real users, or they will be redirected through the bot IdP. Changes take a few minutes to take effect.
</Callout>

## Step 5 — Register a meet login per user

Create one meet login for each Workspace user, referencing the `workspace_id` from Step 1.

```bash
curl -X POST https://api.meetingbaas.com/v2/meet-logins \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "f0e1d2c3-b4a5-6789-0123-456789abcdef",
    "name": "Production Bot Pool — Account 1",
    "email": "bot1@bots.acme.com",
    "email_group": "bots@bots.acme.com"
  }'
```

| Field | Required | Notes |
|-------|----------|-------|
| `workspace_id` | ✅ | UUID of the parent workspace. |
| `name` | ✅ | Friendly label. Not unique. |
| `email` | ✅ | The Workspace user's email. Its domain must match the workspace domain (or a subdomain — e.g. `bot1@dev.bots.acme.com` is valid for workspace domain `bots.acme.com`). |
| `email_group` | optional | Google Group address for round-robin pooling and verified-queue admission. Logins sharing the same `email_group` form one pool. Same domain rule applies. |
| `extra` | optional | Free-form JSON for your own tags (filterable on the list endpoint). |

<Callout type="info">
Each `email` may exist at most once per team (`409 Conflict` on duplicates). An `email`/`email_group` whose domain doesn't match the workspace returns `422 Unprocessable Entity`. An unknown `workspace_id` returns `404 Not Found`.
</Callout>

Repeat for each user. Logins sharing an `email_group` form a round-robin pool — add more logins to increase concurrent capacity (each login handles up to 20 concurrent sessions by default).

## You're ready

With at least one **active** workspace and one **active** login, you can send authenticated bots. Continue to [Sending Authenticated Bots](/docs/api-v2/authenticated-bots/meet/sending-authenticated-bots).

## Maintenance

### Rotating the keypair

Rotate a workspace's certificate and key by sending **both** `cert_pem` and `private_key_pem` to `PATCH /v2/meet-workspaces/{workspace_id}`. The new pair takes effect immediately for all logins under the workspace, so **upload the new certificate to Google Admin Console at the same time** — there is a brief window where the stored cert and Google's cert must match.

### Re-enabling an invalid resource

When a workspace or login flips to `invalid`, fix the underlying cause (re-upload a matching cert, complete a user's interactive "Welcome to Workspace" login — temporarily removing it from the SSO scope if needed, un-suspend the account), then re-enable it with a `PATCH` (`PATCH /v2/meet-workspaces/{workspace_id}` or `PATCH /v2/meet-logins/{credential_id}`). Check `last_error_message` for the reason.

### Deleting a workspace

`DELETE /v2/meet-workspaces/{workspace_id}` **cascades to all of its logins**. Delete a single login with `DELETE /v2/meet-logins/{credential_id}`.


---

## Microsoft Teams Authentication

Send authenticated Microsoft Teams bots that sign in as a Microsoft 365 user with stored credentials, enter sign-in-restricted meetings, and get admitted past the lobby

### Source: ./content/docs/api-v2/authenticated-bots/teams/index.mdx


# Authenticated Microsoft Teams Bots

By default, Meeting BaaS bots join Microsoft Teams as anonymous guests. That works for open meetings, but it falls short when a meeting is **restricted to signed-in users**, restricted to the organizer's organization, or sends guests to a **lobby**.

Authenticated Teams bots solve this. Each bot signs in as a real **Microsoft 365 user** from a tenant you control, using **stored credentials (email + password)**, before it joins the call. To Teams, the bot looks like any other signed-in participant.

<Callout type="info">
Teams authentication uses a **username + password** sign-in on `login.microsoftonline.com` — not SAML SSO like Google Meet. That means **no identity provider, no certificate, and no keypair** to configure. The one requirement is that the account is provisioned **MFA-free** (see [Setup](/docs/api-v2/authenticated-bots/teams/setup)). Leave `teams_config` `null` for anonymous Teams joins.
</Callout>

## Why authenticate

| Scenario | Anonymous bot | Authenticated bot |
|----------|---------------|-------------------|
| Open meeting, anyone with link | ✅ Joins | ✅ Joins |
| "Only people in my org can bypass the lobby" | ⏳ Waits in lobby | ✅ Admitted as an org user |
| Meeting restricted to signed-in users | ❌ `TEAMS_LOGIN_REQUIRED` | ✅ Joins as a signed-in user |
| Recording as a named, consistent identity | ❌ Anonymous guest | ✅ Joins under the account's display name |

## How it works

Authentication is built on three resources. You configure the first two once, then reference them per bot.

<Steps>
<Step>
**Teams Workspace** — the parent resource representing one Microsoft 365 tenant. It groups the logins under a single tenant domain. Unlike a Meet workspace, it holds **no certificate or keypair** — Teams sign-in is credential-based. You create one per Microsoft 365 tenant. See [Setup](/docs/api-v2/authenticated-bots/teams/setup).
</Step>
<Step>
**Teams Logins** — one per Microsoft 365 account the bots sign in as, storing the account's `email` and `password` (the password is encrypted at rest and never returned). Many logins can share a single workspace, and can be grouped into round-robin pools by `email_group`.
</Step>
<Step>
**`teams_config` on the bot** — when you create a bot, you tell it which login (or pool) to use. The dispatcher resolves the credentials, the bot types them into `login.microsoftonline.com`, and then joins the meeting as the signed-in user.
</Step>
</Steps>

```text
Teams Workspace (Microsoft 365 tenant domain)
        │
        ├── Teams Login  bot1@acme.onmicrosoft.com   ┐
        ├── Teams Login  bot2@acme.onmicrosoft.com   ├─ email_group: bots@acme.onmicrosoft.com (round-robin pool)
        └── Teams Login  bot3@acme.onmicrosoft.com   ┘
                                │
        POST /v2/bots  { teams_config: { email_group: "bots@acme.onmicrosoft.com" } }
                                │
                 least-loaded active login is assigned → bot signs in → joins Teams
```

## The `teams_config` object

All Teams authentication options are passed in a single `teams_config` object on `POST /v2/bots`:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://teams.microsoft.com/meet/1234567890?p=AbCdEfGhIj",
  "teams_config": {
    "email_group": "bots@acme.onmicrosoft.com",
    "fallback": "fail"
  }
}
```

| Parameter | Description |
|-----------|-------------|
| `email_group` | Round-robin pool selector. The bot is assigned the **least-loaded active login** in this pool. Preferred for most use cases — **takes priority over `credential_id`**. Pass `""` to round-robin across all of the team's active logins. |
| `credential_id` | Pin one specific login (UUID) for this bot. |
| `fallback` | What to do when no login slot is available: `fail` (default) fails bot creation with `TEAMS_LOGIN_UNAVAILABLE`; `anonymous` silently falls back to an anonymous join. |

Leave `teams_config` `null` for anonymous Teams joins, Zoom, or Google Meet.

## Key concepts

### Getting past the lobby

Signing in is what gets the bot admitted. When the account belongs to the **organizer's organization** (or the meeting's lobby policy admits people in the org), the authenticated bot is let in automatically instead of waiting in the lobby as an anonymous guest. For meetings restricted to signed-in users, an authenticated bot is the only way in — an anonymous bot fails with `TEAMS_LOGIN_REQUIRED`.

### MFA must be off

The bot types the account's password on `login.microsoftonline.com`. If the tenant forces multi-factor authentication or security-info registration, sign-in stalls on the **"Let's keep your account secure"** page and the login fails. The bot accounts must therefore be provisioned **MFA-free** — turn off Security Defaults or exclude the bot accounts from your MFA Conditional Access policy. This is the single most important part of [Setup](/docs/api-v2/authenticated-bots/teams/setup).

### Round-robin pools and concurrency

Each login supports up to **20 concurrent sessions**. When you dispatch bots with an `email_group`, the assigner picks the least-loaded active login and skips any login at capacity. If every login in a pool is saturated, bot creation fails with `TEAMS_LOGIN_UNAVAILABLE` (or falls back to anonymous, per your `fallback` setting). Create more logins to raise the ceiling, and configure a [utilization alert](/docs/api-v2/alerts) to stay ahead of saturation (the [utilization endpoint](/docs/api-v2/authenticated-bots/teams/sending-authenticated-bots#monitoring-pool-utilization) gives an on-demand view).

### States

Both workspaces and logins track health with a `state` field:

- **`active`** — healthy and usable.
- **`invalid`** — the system auto-disabled the resource after a failure (a bad-credentials rejection, an MFA/security-info prompt, or a login timeout). Re-enable manually via `PATCH` after fixing the underlying issue.

When a resource flips to `invalid`, `last_error_message` and `last_error_at` explain why.

### Security

Account passwords are encrypted at rest using **AES-256-GCM**. The `password` is **write-only** — never returned in any API response, on create or on subsequent reads. To change it, send a new `password` via `PATCH /v2/teams-logins/{credential_id}`.

## Pages in this section

<Cards>
  <Card title="Setup" href="/docs/api-v2/authenticated-bots/teams/setup">
    Provision an MFA-free Microsoft 365 account, create a teams workspace, and register teams logins.
  </Card>
  <Card title="Sending Authenticated Bots" href="/docs/api-v2/authenticated-bots/teams/sending-authenticated-bots">
    Use `teams_config` to send authenticated bots, manage pools, configure fallback, and monitor utilization.
  </Card>
</Cards>

## FAQ

<Accordions type="single">

<Accordion title="Do I need authenticated bots for every Microsoft Teams meeting?">
No. Anonymous bots join open meetings fine. Use authenticated bots only when a meeting is **restricted to signed-in or in-organization users**, or when you need to **be admitted past the lobby** as an org member. Leave `teams_config` `null` for everything else.
</Accordion>

<Accordion title="How is this different from Google Meet authentication?">
Google Meet uses **SAML SSO** — Meeting BaaS acts as an identity provider and you configure a Legacy SSO profile plus a signing certificate in the Google Admin Console. Microsoft Teams uses a plain **username + password** sign-in, so there is no IdP, no certificate, and no keypair. The trade-off is that you must provision the account **MFA-free** and store its password (encrypted at rest).
</Accordion>

<Accordion title="Why does the account have to be MFA-free?">
The bot signs in by typing the password on `login.microsoftonline.com`. Any forced multi-factor or security-info step (the "Let's keep your account secure" page) has no human to complete it, so the login stalls and fails with `TEAMS_LOGIN_FAILED_MFA_REQUIRED`. Turn off Security Defaults, or exclude the bot accounts from your MFA Conditional Access policy. Keep MFA on for your real users. See [Setup](/docs/api-v2/authenticated-bots/teams/setup).
</Accordion>

<Accordion title="How many bots can join at once?">
Each teams login supports up to **20 concurrent sessions**, and capacity scales linearly with the number of active logins in a pool. To raise the ceiling, add more logins. Configure a [utilization alert](/docs/api-v2/alerts) so you're warned before you saturate.
</Accordion>

<Accordion title="When should I use credential_id vs email_group?">
Use `email_group` for round-robin load balancing across a pool (recommended — it takes priority when both are set). Use `credential_id` when you need a specific, fixed login for a bot.
</Accordion>

<Accordion title="What happens if the whole pool is busy?">
Bot creation returns `TEAMS_LOGIN_UNAVAILABLE` when `teams_config.fallback` is `fail` (the default), or the bot silently joins anonymously when `fallback` is `anonymous`. Add logins or set the fallback based on whether an authenticated identity is mandatory.
</Accordion>

<Accordion title="A login flipped to invalid — what do I do?">
The system auto-disables a login after a failure (bad credentials, an MFA/security-info prompt, or a sign-in timeout). Check `last_error_message`, fix the cause (reset and update the password, turn off MFA for the account, un-suspend it), then re-enable it with a `PATCH`.
</Accordion>

<Accordion title="Can I retrieve the account password later?">
No. The `password` is encrypted at rest and **never returned** in any response. If it changes, send the new value via `PATCH /v2/teams-logins/{credential_id}`.
</Accordion>

</Accordions>

## Related resources

- [Teams Workspaces API](/docs/api-v2/reference/teams-workspaces/createTeamsWorkspace) — manage the Microsoft 365 tenant grouping
- [Teams Logins API](/docs/api-v2/reference/teams-logins/createTeamsLogin) — manage the Microsoft 365 identities bots sign in as
- [Error Codes](/docs/api-v2/error-codes) — `TEAMS_LOGIN_*` failure reasons
- [Alerts](/docs/api-v2/alerts) — monitor pool utilization and saturation


---

## Sending Authenticated Bots

Use teams_config to send authenticated Microsoft Teams bots, manage round-robin pools, configure fallback behavior, and monitor login pool utilization

### Source: ./content/docs/api-v2/authenticated-bots/teams/sending-authenticated-bots.mdx


# Sending Authenticated Bots

Once you have at least one **active** teams workspace and login (see [Setup](/docs/api-v2/authenticated-bots/teams/setup)), add a `teams_config` object to your `POST /v2/bots` request to make the bot sign in before joining.

## Round-robin pool (recommended)

Assign the bot to the least-loaded active login in a pool by passing `email_group`. This spreads load across all logins sharing that group and is the right default for unattended recording at scale.

```bash
curl -X POST https://api.meetingbaas.com/v2/bots \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "bot_name": "Recording Bot",
    "meeting_url": "https://teams.microsoft.com/meet/1234567890?p=AbCdEfGhIj",
    "teams_config": {
      "email_group": "bots@acme.onmicrosoft.com",
      "fallback": "fail"
    }
  }'
```

To round-robin across **all** of your team's active logins without filtering by group, pass an empty string:

```json
{ "teams_config": { "email_group": "" } }
```

## Pin a specific login

Use `credential_id` to force the bot to use one particular login.

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://teams.microsoft.com/meet/1234567890?p=AbCdEfGhIj",
  "teams_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

<Callout type="info">
If you set both `email_group` and `credential_id`, **`email_group` wins** — the pool selector takes priority. Use `credential_id` alone when you need a deterministic, fixed identity.
</Callout>

## Fallback behavior

`fallback` controls what happens when no login slot is available (the whole pool is saturated, or no matching active login exists):

| Value | Behavior |
|-------|----------|
| `fail` (default) | Bot creation fails immediately with `TEAMS_LOGIN_UNAVAILABLE`. Use this when an authenticated identity is mandatory. |
| `anonymous` | The bot silently falls back to an anonymous (non-authenticated) join. Use this when getting *a* bot in matters more than its identity. |

```json
{ "teams_config": { "email_group": "bots@acme.onmicrosoft.com", "fallback": "anonymous" } }
```

## Getting admitted past the lobby

Signing in is what gets the bot admitted. When the login account belongs to the **organizer's organization** — or the meeting's lobby policy admits people in the org — the authenticated bot is let in automatically instead of waiting as an anonymous guest. For meetings restricted to signed-in users, an authenticated bot is the only way in; an anonymous bot fails with `TEAMS_LOGIN_REQUIRED`. Use accounts in (or federated with) the organizer's tenant when you need reliable, unattended admission.

## Concurrency and capacity

Each login supports up to **20 concurrent sessions**. The dispatcher:

1. Filters to **active** logins matching your selector.
2. Picks the one with the lowest `active_session_count`.
3. Skips any login already at capacity.

If every candidate is saturated, the request fails with `TEAMS_LOGIN_UNAVAILABLE` (or falls back to anonymous). To raise the ceiling, **add more logins** to the pool — capacity scales linearly with the number of active logins.

## Monitoring pool utilization

### Configure a utilization alert first (recommended)

Don't wait until bots start failing. Set up a **login utilization** threshold alert so you're notified automatically as your pool fills up — for example, alert when utilization reaches **70%**, giving you time to add logins before you hit the ceiling. Pair it with an operational alert on `TEAMS_LOGIN_UNAVAILABLE` so you also hear about it the moment a bot actually fails to get an authenticated slot. Both are configured from the **Alerts** section of your dashboard. See [Alerts](/docs/api-v2/alerts).

### Check utilization on demand

For an ad-hoc or programmatic view, call `GET /v2/teams-logins/utilization` to see live concurrency across your pool. It's cheap to poll and returns uncached, live counters.

```bash
curl https://api.meetingbaas.com/v2/teams-logins/utilization \
  -H "x-meeting-baas-api-key: $API_KEY"
```

```json
{
  "success": true,
  "data": {
    "logins_total": 5,
    "logins_active": 5,
    "logins_invalid": 0,
    "concurrent_sessions": 42,
    "concurrent_capacity": 100,
    "utilization_pct": 42,
    "by_email_group": [
      { "email_group": "bots@acme.onmicrosoft.com", "logins": 5, "concurrent": 42, "capacity": 100 }
    ]
  }
}
```

| Field | Meaning |
|-------|---------|
| `logins_total` / `logins_active` / `logins_invalid` | Login counts for your team by state. |
| `concurrent_sessions` | Bots currently in flight using your auth pool (sum of `active_session_count` across active logins). |
| `concurrent_capacity` | `logins_active × 20` (the per-login session limit). |
| `utilization_pct` | `concurrent_sessions / concurrent_capacity`, as a percentage. |
| `by_email_group` | The same metrics broken down per pool. |

## Troubleshooting

| Error code | Meaning | What to do |
|------------|---------|------------|
| `TEAMS_LOGIN_UNAVAILABLE` | No login slot was available (pool saturated or no matching active login) and `fallback` was `fail`. | Add logins, lower concurrency, or set `fallback: "anonymous"`. Watch utilization. |
| `TEAMS_LOGIN_REQUIRED` | The meeting required a signed-in user but the bot could not authenticate. | Ensure `teams_config` is set and the selected login is `active`. |
| `TEAMS_LOGIN_FAILED_BAD_CREDENTIALS` | Microsoft rejected the email/password. | Update the stored `password` via `PATCH /v2/teams-logins/{credential_id}` and confirm the account isn't locked. The login auto-flips to `invalid`; re-enable after fixing. |
| `TEAMS_LOGIN_FAILED_MFA_REQUIRED` | Sign-in hit the "Let's keep your account secure" / MFA page. | Make the account MFA-free (turn off Security Defaults or exclude it from your MFA policy), complete one interactive sign-in, then re-enable the login. |
| `TEAMS_LOGIN_FAILED_TIMEOUT` | The sign-in did not complete in time. | Confirm the account isn't suspended and MFA is off; retry. |

See [Error Codes](/docs/api-v2/error-codes) for the full list. These appear in the bot's `bot.failed` webhook and in the bot details `error_code` field.

## Related resources

- [Setup](/docs/api-v2/authenticated-bots/teams/setup) — one-time workspace and login configuration
- [Create a bot](/docs/api-v2/reference/bots/createBot) — full bot creation reference
- [Teams Logins utilization](/docs/api-v2/reference/teams-logins/getTeamsLoginUtilization) — pool metrics endpoint


---

## Setup

Provision an MFA-free Microsoft 365 account, create a teams workspace, and register teams logins for authenticated Microsoft Teams bots

### Source: ./content/docs/api-v2/authenticated-bots/teams/setup.mdx


# Setting Up Microsoft Teams Authentication

Authenticated Teams bots sign in to a Microsoft 365 account **you control** with a stored email and password. Unlike Google Meet, there is **no SAML identity provider, no certificate, and no keypair** to configure — but the account must be provisioned so a bot can complete sign-in unattended. This guide walks through the one-time setup.

<Callout type="warn">
**The bot account must be MFA-free.** The bot signs in by typing the password on `login.microsoftonline.com`. If your tenant forces multi-factor authentication or security-info registration, sign-in stalls on the **"Let's keep your account secure"** page and fails. Provision the bot accounts so they never hit that page — and keep MFA **on** for your real users. Scope it one of two ways:

- **Turn off Security Defaults (simplest):** For a tenant dedicated to bots, disable Security Defaults so no account is forced into MFA.
- **Exclude the bots from a Conditional Access policy (recommended for mixed tenants):** Keep MFA for humans, put the bot accounts in a dedicated group (for example `svc-teams-bots`), and **exclude that group** from your "require MFA" policy. Requires Microsoft Entra ID P1.

Either way, the bot accounts must reach a password-only sign-in with no security-info prompt.

</Callout>

## Prerequisites

- A Microsoft 365 tenant with **admin** access to the [Microsoft Entra admin center](https://entra.microsoft.com) and [Microsoft 365 admin center](https://admin.microsoft.com).
- Bot accounts isolated from your human users — a dedicated tenant, or a dedicated group excluded from MFA.
- A Microsoft Teams license for each bot account (so it can join and be admitted like a member).
- A Meeting BaaS v2 API key with full access.

## Overview

<Steps>
  <Step>
    Create a **Microsoft 365 account** for the bot and assign it a Teams
    license.
  </Step>
  <Step>
    Make the account **MFA-free** (Security Defaults off, or exclude it from
    your MFA policy).
  </Step>
  <Step>Complete the account's **first interactive sign-in** once.</Step>
  <Step>
    Create a **teams workspace** (the tenant grouping) and register a **teams
    login** per account.
  </Step>
</Steps>

## Step 1 — Create the Microsoft 365 account

The simplest path is the **[Microsoft 365 admin center](https://admin.microsoft.com)** → **Users → Active users → Add a user**: set a clear username (for example `bot1@acme.onmicrosoft.com`) and a strong password you'll store with Meeting BaaS (uncheck **"Require this user to change their password"**) — this wizard can also assign the license in the same flow (next). The new account then shows up under **Active users**:

<ImageZoom
  src={'/assets/teams-sso/1-create-user-m365.png'}
  alt="Microsoft 365 admin center → Users → Active users, showing the created bot account"
  width={2400}
  height={1136}
  className="rounded-lg border"
/>

You can also create it in the **[Microsoft Entra admin center](https://entra.microsoft.com)** → **Users → All users → + New user → Create new user**. In Entra, "Users" sits under the **Identity** group in the left nav; if you don't see it, click **Show more** or type **Users** in the top search bar.

<ImageZoom
  src={'/assets/teams-sso/2-create-user-entra.png'}
  alt="Microsoft Entra admin center → Users → the New user button in the command bar"
  width={2400}
  height={1136}
  className="rounded-lg border"
/>

Then give the account a **Microsoft Teams** license (part of most Microsoft 365 / Office 365 plans): in the [Microsoft 365 admin center](https://admin.microsoft.com), select the bot in **Users → Active users** and click **Manage product licenses** (you can also do this inside the **Add a user** wizard above). A bot without a Teams license can't be admitted as an organization member.

<ImageZoom
  src={'/assets/teams-sso/3-assign-license.png'}
  alt="Microsoft 365 admin center: bot selected, Manage product licenses in the command bar"
  width={2400}
  height={1136}
  className="rounded-lg border"
/>

<Callout type="tip">
  Put your bot accounts in a dedicated group (for example `svc-teams-bots`).
  You'll use it for the MFA setup in Step 2, and you can reuse its
  address as the `email_group` for round-robin pooling in Step 4.
</Callout>

## Step 2 — Make the account MFA-free

The bot signs in by typing the password on `login.microsoftonline.com`, so anything that forces multi-factor or security-info registration stalls it on the **"Let's keep your account secure"** page. Two things can force that on a Teams sign-in today:

1. **Security Defaults** — the tenant-wide toggle that makes everyone register for and use MFA.
2. **Conditional Access "require MFA" policies** — including the **Microsoft-managed** ones Entra now auto-creates on licensed tenants (see Option C).

<Callout type="info">
Microsoft's 2024–2025 **mandatory MFA** rollout only covers the **admin portals and Azure resource management** — it does **not** block a bot's interactive sign-in to Teams/Office, so that mandate isn't your blocker. The two items above are.
</Callout>

Pick the option that matches your tenant.

<Steps>

<Step>
### Option A — Disable Security Defaults (free / dedicated bot tenant)

If the tenant has **no** Entra ID P1/P2 or Microsoft 365 Business Premium license (so no Conditional Access), turning off Security Defaults is enough.

1. Go to **Entra ID → Overview → Properties**, scroll to the bottom and open **Manage security defaults**, set **Security defaults** to **Disabled (not recommended)**, and **Save**. Some tenants label the top node **Identity** instead of **Entra ID** — it's the same **Properties** page. (Requires the **Conditional Access Administrator** role.)
2. Set the bot's per-user MFA state to **Disabled**: **Identity → Users → All users → Per-user MFA** (in the command bar, or under the **···** menu) → select the account → **Disabled** → **Save**. (`Disabled` is the default, so usually it's already set.)

<ImageZoom
  src={'/assets/teams-sso/4-disable-security-defaults.png'}
  alt="Microsoft Entra admin center: Entra ID → Overview → Properties → Manage security defaults set to Disabled"
  width={2400}
  height={1137}
  className="rounded-lg border"
/>

<Callout type="warn">
Only disable Security Defaults on a tenant **dedicated to bots** — it drops baseline MFA for everyone in the tenant. On a tenant with real users, use **Option B**.
</Callout>
</Step>

<Step>
### Option B — Turn MFA off for just the bot (per-user MFA — easiest way to keep people on MFA)

Keep MFA on for your real users and switch it off for the bot only — no Conditional Access or premium license needed. First make sure **Security Defaults** is **Off** (Option A, step 1), since per-user MFA is ignored while Security Defaults is on. Then, in the **[Microsoft 365 admin center](https://admin.microsoft.com)** → **Users → Active users**, tick the bot, click **Multi-factor authentication** in the command bar, select the account, and set its status to **Disabled**.

<ImageZoom
  src={'/assets/teams-sso/5-per-user-mfa.png'}
  alt="Microsoft 365 admin center → Active users → the Multi-factor authentication button (set the bot's per-user MFA to Disabled)"
  width={2400}
  height={1134}
  className="rounded-lg border"
/>
</Step>

<Step>
### Option C — Exclude the bot via Conditional Access (tenants that enforce MFA with CA)

If your tenant enforces MFA through **Conditional Access** — including the **Microsoft-managed** policies Entra auto-creates on **Entra ID P1/P2 or Business Premium** tenants — per-user MFA won't exempt the bot; you have to exclude it from those policies.

1. Make sure **Security Defaults** is **Off** (Option A, step 1) — Conditional Access and Security Defaults can't both be on.
2. Put the bot accounts in a dedicated group, e.g. `svc-teams-bots`.
3. Exclude that group from **every** "require MFA" policy — your own **and the Microsoft-managed** ones (rows with **Created by = Microsoft**, e.g. *"Multifactor authentication for all users"*): **Protection → Conditional Access → Policies** → open each MFA policy → **Assignments → Users → Exclude → Users and groups** → add `svc-teams-bots` → **Save**. You can't delete the Microsoft-managed policies, but you can exclude a group or set them **Off**.

<Callout type="warn">
**Re-check this periodically.** On P2 / Business Premium tenants, Microsoft auto-creates Conditional Access MFA policies in **report-only** and **auto-enables them ~45 days later**. If a new *"Multifactor authentication for all users"* policy appears, exclude your bot group from it (or set it Off) before it turns on — otherwise the bot starts failing sign-in weeks later.
</Callout>
</Step>

</Steps>

The end state, either way: signing in with the bot account is **email → password → "Stay signed in?"** with **no** "Let's keep your account secure" prompt in between — verify in [Step 3](#step-3--complete-the-first-interactive-sign-in).

## Step 3 — Complete the first interactive sign-in

Sign in to the bot account **once** interactively at [https://login.microsoftonline.com](https://login.microsoftonline.com) and click through **"Stay signed in?"**. This clears any first-run interstitials so the bot's automated sign-in reaches the password step cleanly. If you still see a "keep your account secure" page here, MFA is not fully off — revisit Step 2.

<Callout type="tip">
  Set the account's language to **English (United States)** so the sign-in and
  Teams UIs are in the expected state.
</Callout>

## Step 4 — Register the workspace and logins

### Create a teams workspace

A teams workspace groups all logins for one Microsoft 365 tenant. It stores no secrets — just the tenant domain.

```bash
curl -X POST https://api.meetingbaas.com/v2/teams-workspaces \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Bots Tenant",
    "domain": "acme.onmicrosoft.com"
  }'
```

| Field    | Required | Notes                                                                                                      |
| -------- | -------- | ---------------------------------------------------------------------------------------------------------- |
| `domain` | ✅       | The Microsoft 365 tenant primary domain (for example `acme.onmicrosoft.com`, or a verified custom domain). |
| `name`   | optional | Friendly label. Not unique.                                                                                |
| `extra`  | optional | Free-form JSON for your own tags.                                                                          |

The response includes the `workspace_id` you'll reference when creating logins:

```json
{
  "success": true,
  "data": {
    "workspace_id": "f0e1d2c3-b4a5-6789-0123-456789abcdef",
    "name": "Acme Bots Tenant",
    "domain": "acme.onmicrosoft.com",
    "state": "active",
    "created_at": "2026-07-29T10:00:00.000Z",
    "updated_at": "2026-07-29T10:00:00.000Z"
  }
}
```

### Register a teams login per account

Create one teams login for each Microsoft 365 account, referencing the `workspace_id` above. The `password` is encrypted at rest and never returned.

```bash
curl -X POST https://api.meetingbaas.com/v2/teams-logins \
  -H "x-meeting-baas-api-key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "workspace_id": "f0e1d2c3-b4a5-6789-0123-456789abcdef",
    "name": "Production Bot Pool — Account 1",
    "email": "bot1@acme.onmicrosoft.com",
    "password": "the-account-password",
    "email_group": "bots@acme.onmicrosoft.com"
  }'
```

| Field          | Required | Notes                                                                                      |
| -------------- | -------- | ------------------------------------------------------------------------------------------ |
| `workspace_id` | ✅       | UUID of the parent teams workspace.                                                        |
| `name`         | ✅       | Friendly label. Not unique.                                                                |
| `email`        | ✅       | The Microsoft 365 account the bot signs in as.                                             |
| `password`     | ✅       | The account password. **Write-only** — encrypted at rest (AES-256-GCM) and never returned. |
| `email_group`  | optional | Address for round-robin pooling. Logins sharing the same `email_group` form one pool.      |
| `extra`        | optional | Free-form JSON for your own tags (filterable on the list endpoint).                        |

<Callout type="info">
  Each `email` may exist at most once per team (`409 Conflict` on duplicates).
  An unknown `workspace_id` returns `404 Not Found`.
</Callout>

Repeat for each account. Logins sharing an `email_group` form a round-robin pool — add more logins to increase concurrent capacity (each login handles up to 20 concurrent sessions by default).

## You're ready

With at least one **active** workspace and one **active** login, you can send authenticated bots. Continue to [Sending Authenticated Bots](/docs/api-v2/authenticated-bots/teams/sending-authenticated-bots).

## Maintenance

### Rotating the password

When an account's password changes, send the new value to `PATCH /v2/teams-logins/{credential_id}`. It's re-encrypted at rest immediately; keep the Microsoft 365 account and the stored login in sync so the bot can sign in.

### Re-enabling an invalid login

When a login flips to `invalid`, fix the underlying cause (update the password, turn MFA off for the account, un-suspend it), then re-enable it with a `PATCH` (`PATCH /v2/teams-logins/{credential_id}`). Check `last_error_message` for the reason.

### Deleting a workspace

`DELETE /v2/teams-workspaces/{workspace_id}` **cascades to all of its logins**. Delete a single login with `DELETE /v2/teams-logins/{credential_id}`.


---

## Zoom Credentials

Store and manage Zoom SDK credentials and OAuth tokens securely with the v2 Credentials API

### Source: ./content/docs/api-v2/authenticated-bots/zoom/credentials.mdx


# Zoom Credentials API

The v2 Credentials API provides secure storage for your Zoom app credentials and OAuth tokens. Instead of passing SDK credentials with every bot request, you can store them once and reference them by ID.

## Overview

The `/v2/zoom-credentials` endpoint lets you:

- Store Zoom app credentials (SDK client ID and secret)
- Exchange OAuth authorization codes for tokens
- Manage multiple credentials for different Zoom users
- Track credential health with state and error tracking

All credentials are encrypted at rest using **AES-256-GCM**. Secrets and tokens are never returned in API responses.

## Credential Types

### App-Only Credentials

Store your Zoom app's SDK credentials. Use these when your bots only join meetings within your own Zoom organization (internal meetings).

**What's stored:**
- Client ID (SDK Key)
- Client Secret (SDK Secret)

**Use case:** Recording your team's meetings without OBF tokens.

### User Credentials

Store OAuth tokens for a specific Zoom user who authorized your app. Use these for OBF (On Behalf Of) token support when joining external meetings.

**What's stored:**
- Client ID and Secret
- Access token (encrypted)
- Refresh token (encrypted)
- Zoom user ID and account ID
- Zoom email and display name (captured from Zoom's `/users/me` API at OAuth time, requires the `user:read:user` scope)
- Granted scopes
- Optional `extra` JSON object you supply to tag the credential (e.g. internal user ID, environment)

**Use case:** Building a product where customers authorize your bot to join their meetings.

## Creating Credentials

### App-Only Credentials

Store SDK credentials for internal meeting access:

<Tabs items={['cURL', 'Python', 'JavaScript']}>
  <Tab value="cURL">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/zoom-credentials" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "name": "Production Zoom App",
               "client_id": "YOUR_ZOOM_CLIENT_ID",
               "client_secret": "YOUR_ZOOM_CLIENT_SECRET"
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.post(
        "https://api.meetingbaas.com/v2/zoom-credentials",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "name": "Production Zoom App",
            "client_id": "YOUR_ZOOM_CLIENT_ID",
            "client_secret": "YOUR_ZOOM_CLIENT_SECRET"
        }
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        name: "Production Zoom App",
        client_id: "YOUR_ZOOM_CLIENT_ID",
        client_secret: "YOUR_ZOOM_CLIENT_SECRET",
      }),
    });
    console.log(await response.json());
    ```
  </Tab>
</Tabs>

**Response:**

```json
{
  "success": true,
  "data": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "name": "Production Zoom App",
    "credential_type": "app",
    "zoom_user_id": null,
    "zoom_account_id": null,
    "zoom_email": null,
    "zoom_display_name": null,
    "scopes": null,
    "state": "active",
    "last_error_message": null,
    "last_error_at": null,
    "extra": null,
    "created_at": "2026-02-10T10:00:00Z",
    "updated_at": "2026-02-10T10:00:00Z"
  }
}
```

Save the `credential_id` — you'll use it when creating bots.

### User Credentials (with OAuth)

After a user completes the OAuth consent flow, exchange the authorization code for tokens:

<Tabs items={['cURL', 'Python', 'JavaScript']}>
  <Tab value="cURL">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/zoom-credentials" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "name": "John Doe - Acme Corp",
               "client_id": "YOUR_ZOOM_CLIENT_ID",
               "client_secret": "YOUR_ZOOM_CLIENT_SECRET",
               "authorization_code": "AUTHORIZATION_CODE_FROM_ZOOM",
               "redirect_uri": "https://your-app.com/oauth/callback"
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.post(
        "https://api.meetingbaas.com/v2/zoom-credentials",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "name": "John Doe - Acme Corp",
            "client_id": "YOUR_ZOOM_CLIENT_ID",
            "client_secret": "YOUR_ZOOM_CLIENT_SECRET",
            "authorization_code": "AUTHORIZATION_CODE_FROM_ZOOM",
            "redirect_uri": "https://your-app.com/oauth/callback"
        }
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        name: "John Doe - Acme Corp",
        client_id: "YOUR_ZOOM_CLIENT_ID",
        client_secret: "YOUR_ZOOM_CLIENT_SECRET",
        authorization_code: "AUTHORIZATION_CODE_FROM_ZOOM",
        redirect_uri: "https://your-app.com/oauth/callback",
      }),
    });
    console.log(await response.json());
    ```
  </Tab>
</Tabs>

**Response:**

```json
{
  "success": true,
  "data": {
    "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    "name": "John Doe - Acme Corp",
    "credential_type": "user",
    "zoom_user_id": "SeJwoMGwTCu52501SbDC0Q",
    "zoom_account_id": "AplWZ5oMSouJOw9zu0cmKQ",
    "zoom_email": "john.doe@acme.com",
    "zoom_display_name": "John Doe",
    "scopes": "user:read:token,user:read:user,user:read:zak",
    "state": "active",
    "last_error_message": null,
    "last_error_at": null,
    "extra": null,
    "created_at": "2026-02-10T10:00:00Z",
    "updated_at": "2026-02-10T10:00:00Z"
  }
}
```

<Callout>
**Important:** The `redirect_uri` must exactly match the URI registered in your Zoom app and used in the OAuth authorization URL.
</Callout>

<Callout>
**Showing the connected account in your UI:** `zoom_email` and `zoom_display_name` are captured from Zoom's `/users/me` API at OAuth time. Use them to show users which Zoom account is connected — particularly helpful when a user has multiple Zoom accounts and needs to verify the right one is linked.
</Callout>

## Attaching Custom Metadata with `extra`

Both `POST /v2/zoom-credentials` and `PATCH /v2/zoom-credentials/{id}` accept an optional `extra` JSON object that lets you tag the credential with arbitrary key/value pairs your application cares about. The API stores it as-is and never interprets it.

```bash
curl -X POST "https://api.meetingbaas.com/v2/zoom-credentials" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "name": "John Doe - Acme Corp",
           "client_id": "YOUR_ZOOM_CLIENT_ID",
           "client_secret": "YOUR_ZOOM_CLIENT_SECRET",
           "authorization_code": "AUTHORIZATION_CODE_FROM_ZOOM",
           "redirect_uri": "https://your-app.com/oauth/callback",
           "extra": {
             "internal_user_id": "u_42",
             "environment": "production",
             "tenant": "acme"
           }
         }'
```

Common uses:
- Correlate the credential with a record in your own database (e.g. `internal_user_id`)
- Tag credentials with environment, region, or tenant for later filtering
- Store anything else your app needs without maintaining a side table

To clear the metadata on an existing credential, send `"extra": null` in a `PATCH` request.

## Active Apps Notifier (AAN) Attribution

When a bot joins a Zoom meeting, Zoom displays the app name in the **Active Apps Notifier (AAN)** — a notice visible to all participants showing which apps are accessing meeting content. The app name is determined by the **SDK credentials** used to initialize the session.

<Callout type="warn">
**Zoom Marketplace Requirement:** During Marketplace review, Zoom requires the AAN to display **your** app name. If the AAN shows "Meeting Baas" instead of your product name, the reviewer may flag this. See [Zoom's AAN documentation](https://developers.zoom.us/docs/meeting-sdk/ui-notices/#active-apps-notifier-aan-use-case).
</Callout>

### How Credentials Control the AAN

When you store a credential (either `app` or `user` type) and reference it via `credential_id` in `zoom_config`, the bot uses **your app's** SDK credentials for the session. This means the AAN displays your app name instead of "Meeting Baas".

- **With a stored credential**: AAN shows **your** app name
- **Without a credential** (e.g., only `obf_token` or `obf_token_url`): AAN shows "Meeting Baas"

### Combining App-Only Credentials with External OBF

If you manage OBF tokens yourself (via `obf_token` or `obf_token_url`) but still want the AAN to show your app name, store an **app-only credential** and combine it with your OBF method:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "obf_token_url": "https://your-api.com/zoom/obf-token"
  }
}
```

This gives you the best of both worlds:
- **Your SDK credentials** from the stored credential control the AAN (your app name)
- **Your OBF backend** continues handling token generation (no changes needed)

You can also manage credentials through the [Meeting BaaS Dashboard](https://app.meetingbaas.com) under the Zoom Credentials section, so you don't need to use the API directly.

To find your SDK credentials in the Zoom Marketplace, see: [Get Meeting SDK Credentials](https://developers.zoom.us/docs/meeting-sdk/get-credentials/#get-meeting-sdk-credentials)

<Callout>
**v1 API users:** In v1, you must pass `zoom_sdk_id` and `zoom_sdk_pwd` with every bot request to control the AAN. v2's credential storage is more secure — store once, reference by ID. See the [Migration Guide](/docs/api-v2/migration-guide#zoom-credentials-and-aan-attribution) for details.
</Callout>

## Using Credentials with Bots

### By Credential ID (Recommended)

Reference the stored credential directly:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901"
  }
}
```

### By Zoom User ID

Look up a credential by the Zoom user ID:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_user_id": "SeJwoMGwTCu52501SbDC0Q"
  }
}
```

This is useful when you store the Zoom user ID in your database and want to find the matching credential automatically.

## Listing Credentials

Get all credentials for your team:

<Tabs items={['cURL', 'Python', 'JavaScript']}>
  <Tab value="cURL">
    ```bash
    curl "https://api.meetingbaas.com/v2/zoom-credentials" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY"
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.get(
        "https://api.meetingbaas.com/v2/zoom-credentials",
        headers={"x-meeting-baas-api-key": "YOUR-API-KEY"}
    )
    for cred in response.json()["data"]:
        print(f"{cred['name']}: {cred['credential_type']} ({cred['state']})")
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
      headers: { "x-meeting-baas-api-key": "YOUR-API-KEY" },
    });
    const { data } = await response.json();
    data.forEach(cred => {
      console.log(`${cred.name}: ${cred.credential_type} (${cred.state})`);
    });
    ```
  </Tab>
</Tabs>

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
      "name": "Production Zoom App",
      "credential_type": "app",
      "zoom_user_id": null,
      "zoom_email": null,
      "zoom_display_name": null,
      "state": "active",
      "extra": null,
      ...
    },
    {
      "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
      "name": "John Doe - Acme Corp",
      "credential_type": "user",
      "zoom_user_id": "SeJwoMGwTCu52501SbDC0Q",
      "zoom_email": "john.doe@acme.com",
      "zoom_display_name": "John Doe",
      "state": "active",
      "extra": { "internal_user_id": "u_42", "environment": "production" },
      ...
    }
  ]
}
```

### Filtering

The list endpoint accepts the following optional query parameters. All filters combine with AND.

| Parameter | Behaviour |
|-----------|-----------|
| `name` | Case-insensitive partial match on `name` |
| `zoom_email` | Case-insensitive partial match on `zoom_email` |
| `zoom_display_name` | Case-insensitive partial match on `zoom_display_name` |
| `zoom_user_id` | Exact match on `zoom_user_id` |
| `credential_type` | Comma-separated list (`app`, `user`) |
| `state` | Comma-separated list (`active`, `invalid`) |
| `extra` | Match values in the `extra` JSON payload using `key:value` syntax. Multiple conditions are comma-separated and must all match. Values are matched exactly (case-sensitive); credentials missing the key are excluded. |

Examples:

```bash
# Find a specific user's credentials by email substring
curl "https://api.meetingbaas.com/v2/zoom-credentials?zoom_email=john.doe" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"

# Only invalid user-type credentials
curl "https://api.meetingbaas.com/v2/zoom-credentials?credential_type=user&state=invalid" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"

# Filter by your own metadata stored in `extra`
curl "https://api.meetingbaas.com/v2/zoom-credentials?extra=internal_user_id:u_42,environment:production" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

## Getting a Single Credential

Retrieve details for a specific credential:

```bash
curl "https://api.meetingbaas.com/v2/zoom-credentials/b2c3d4e5-f6a7-8901-bcde-f12345678901" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

## Updating Credentials

Update an existing credential's name, SDK credentials, or re-authorize with new OAuth tokens.

### Update Name

```bash
curl -X PATCH "https://api.meetingbaas.com/v2/zoom-credentials/b2c3d4e5-f6a7-8901-bcde-f12345678901" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "name": "Jane Doe - Acme Corp"
         }'
```

### Update SDK Credentials

Update both client ID and secret together:

```bash
curl -X PATCH "https://api.meetingbaas.com/v2/zoom-credentials/a1b2c3d4-e5f6-7890-abcd-ef1234567890" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "client_id": "NEW_ZOOM_CLIENT_ID",
           "client_secret": "NEW_ZOOM_CLIENT_SECRET"
         }'
```

### Re-authorize with New OAuth Tokens

If a credential becomes invalid (user revoked access, tokens expired), you can re-authorize by providing a new authorization code. This resets the credential state to "active" and clears any error messages:

```bash
curl -X PATCH "https://api.meetingbaas.com/v2/zoom-credentials/b2c3d4e5-f6a7-8901-bcde-f12345678901" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "client_id": "YOUR_ZOOM_CLIENT_ID",
           "client_secret": "YOUR_ZOOM_CLIENT_SECRET",
           "authorization_code": "NEW_AUTHORIZATION_CODE",
           "redirect_uri": "https://your-app.com/oauth/callback"
         }'
```

<Callout>
Re-authorizing is useful when a credential becomes invalid. Instead of deleting and recreating, update the existing credential to preserve the same `credential_id` in your system.
</Callout>

## Deleting Credentials

Remove a credential and its stored tokens:

```bash
curl -X DELETE "https://api.meetingbaas.com/v2/zoom-credentials/b2c3d4e5-f6a7-8901-bcde-f12345678901" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

<Callout type="warn">
Deleting a credential removes all stored tokens. Bots using this credential will fail to join meetings. The Zoom user would need to re-authorize your app to create a new credential.
</Callout>

## Credential States

### Active

The credential is working and can be used to join meetings.

### Invalid

The credential has failed. Common reasons:

- User revoked app access in Zoom settings
- OAuth token refresh failed
- Zoom account was deactivated
- Required scopes were removed from the app

When a credential becomes invalid:

1. Check `last_error_message` for details
2. Prompt the user to re-authorize your app
3. Update the existing credential with the new authorization code using `PATCH /v2/zoom-credentials/{id}` (this preserves the credential ID and resets the state to "active")

**Example invalid credential:**

```json
{
  "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
  "name": "John Doe - Acme Corp",
  "credential_type": "user",
  "state": "invalid",
  "last_error_message": "Token refresh failed: invalid_grant",
  "last_error_at": "2026-02-09T15:30:00Z",
  ...
}
```

## Security

### Encryption

All sensitive data is encrypted at rest:

- **Client secrets**: AES-256-GCM encrypted
- **Access tokens**: AES-256-GCM encrypted
- **Refresh tokens**: AES-256-GCM encrypted

### What's Never Returned

API responses never include:

- Client secrets
- Access tokens
- Refresh tokens
- Encryption keys

You only receive metadata (IDs, names, states, timestamps).

### Access Control

Credentials are scoped to your team (API key). One team cannot access another team's credentials.

## Error Handling

### Creation Errors

| Status | Meaning |
|--------|---------|
| `400 Bad Request` | Missing required fields or invalid input |
| `400 Bad Request` | `redirect_uri` missing when `authorization_code` provided |
| `400 Bad Request` | Authorization code exchange failed (invalid code or URI mismatch) |

### Common OAuth Exchange Failures

**"invalid_grant"**: The authorization code has expired (valid for ~10 minutes) or was already used. Start a new OAuth flow.

**"redirect_uri_mismatch"**: The `redirect_uri` doesn't match what was used in the authorization URL. Ensure exact match including trailing slashes.

**"invalid_client"**: The client ID or secret is incorrect. Verify your Zoom app credentials.

## Best Practices

### Naming Conventions

Use descriptive names that help you identify credentials:

- **App credentials**: Include environment (e.g., "Production Zoom App", "Staging Bot")
- **User credentials**: Include user identifier (e.g., "John Doe - Acme Corp", "user@company.com")

### Monitoring Credential Health

Periodically check for invalid credentials:

```python
import requests

response = requests.get(
    "https://api.meetingbaas.com/v2/zoom-credentials",
    headers={"x-meeting-baas-api-key": "YOUR-API-KEY"}
)

for cred in response.json()["data"]:
    if cred["state"] == "invalid":
        print(f"Invalid credential: {cred['name']}")
        print(f"  Error: {cred['last_error_message']}")
        print(f"  Since: {cred['last_error_at']}")
        # Notify user to re-authorize
```

### Handle Revocations

Users can revoke your app's access in their Zoom settings. When this happens:

1. The credential state becomes `invalid`
2. Bots using this credential will fail
3. Prompt the user to re-authorize
4. Create a new credential and delete the old one

## FAQ

<Accordions type="single">

<Accordion title="How many credentials can I store?">
There's no hard limit. Store as many as you need for your users.
</Accordion>

<Accordion title="What can I update on an existing credential?">
You can update the name, SDK credentials (client ID and secret together), or re-authorize with new OAuth tokens using `PATCH /v2/zoom-credentials/{id}`. Re-authorizing is useful when a credential becomes invalid.
</Accordion>

<Accordion title="What happens to bots when a credential becomes invalid?">
Bots created with that credential will fail to join with a `ZOOM_ACCESS_TOKEN_ERROR` or similar error. Already-running bots are not affected.
</Accordion>

<Accordion title="How long are OAuth tokens valid?">
Zoom access tokens expire after 1 hour. Meeting BaaS automatically refreshes them using the refresh token. If refresh fails, the credential becomes invalid.
</Accordion>

<Accordion title="Do I need separate credentials for SDK and OBF?">
For internal meetings: App-only credentials are sufficient.
For external meetings: You need user credentials (with OAuth) for OBF token support.
</Accordion>

</Accordions>

## Next Steps

- [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) — Use credentials for external meetings
- [OAuth Consent Flow](/docs/api-v2/authenticated-bots/zoom/oauth-consent-flow) — Build the user authorization flow
- [Zoom App Setup](/docs/api/getting-started/zoom/app-setup) — Create or configure your Zoom app


---

## Zoom Integration

Configure Zoom bots with SDK credentials, OBF tokens, and secure credential management in v2

### Source: ./content/docs/api-v2/authenticated-bots/zoom/index.mdx


# Zoom Integration

Meeting BaaS v2 provides enhanced Zoom integration with secure credential management, improved OBF token handling, and better error tracking.

<Callout type="warn">
**March 2, 2026 Deadline:** Zoom requires OBF tokens for bots joining external meetings. If your bots join meetings hosted by external Zoom accounts, you must implement OBF tokens before this date. See [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) for details and [Zoom's official announcement](https://developers.zoom.us/blog/transition-to-obf-token-meetingsdk-apps/).
</Callout>

## What's New in v2

The v2 API introduces several improvements for Zoom integration:

| Feature | v1 | v2 |
|---------|----|----|
| **Credential Storage** | Separate OAuth connection endpoint | Unified `/v2/zoom-credentials` API |
| **SDK Credentials** | Passed with each bot request | Store once, reference by ID |
| **Encryption** | Basic | AES-256-GCM for secrets and tokens |
| **Credential Types** | OAuth only | App-only (SDK) and User (OAuth) |
| **State Tracking** | Limited | Active/Invalid with error tracking |
| **Configuration** | Multiple top-level params | Single `zoom_config` object |

## Two Approaches

How you integrate with Zoom depends on whose meetings your bots join:

<Cards>
  <Card title="Internal Meetings" href="/docs/api-v2/authenticated-bots/zoom/credentials#app-only-credentials">
    Bots join meetings within your Zoom organization. Store SDK credentials once and reference them in bot requests.
  </Card>
  <Card title="External Meetings" href="/docs/api-v2/authenticated-bots/zoom/obf-tokens">
    Bots join meetings hosted by external accounts. OBF tokens required after March 2, 2026.
  </Card>
</Cards>

## Quick Decision Guide

| Your Use Case | What You Need | Documentation |
|---------------|---------------|---------------|
| Recording your team's meetings | App-only credentials | [Zoom Credentials](/docs/api-v2/authenticated-bots/zoom/credentials) |
| Building a product for customers | User credentials with OBF | [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) |
| Joining meetings hosted by others | OBF tokens | [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) |
| Already managing OAuth yourself | Direct token or Token URL | [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) |

## The `zoom_config` Object

In v2, all Zoom-specific configuration is passed in a single `zoom_config` object:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890"
  }
}
```

Available options within `zoom_config`:

| Parameter | Description |
|-----------|-------------|
| `credential_id` | UUID of a stored credential (recommended for most use cases) |
| `credential_user_id` | Look up stored credential by Zoom user ID |
| `obf_token` | Direct OBF token for one-off joins |
| `obf_token_url` | URL that returns an OBF token at join time |
| `zak_token_url` | URL that returns a ZAK token for host-level access |

## Pages in This Section

<Cards>
  <Card title="Zoom Credentials" href="/docs/api-v2/authenticated-bots/zoom/credentials">
    Store and manage Zoom app credentials and OAuth tokens with the credentials API.
  </Card>
  <Card title="OBF Token Support" href="/docs/api-v2/authenticated-bots/zoom/obf-tokens">
    Implement OBF tokens for external meetings. Covers all integration options.
  </Card>
  <Card title="OAuth Consent Flow" href="/docs/api-v2/authenticated-bots/zoom/oauth-consent-flow">
    Build an OAuth consent flow for your users to authorize your Zoom app.
  </Card>
</Cards>

## Key Concepts

### Credential Types

**App-only credentials** store your Zoom app's SDK credentials (client ID and secret). Use these when your bots only join internal meetings.

**User credentials** store OAuth tokens for a specific Zoom user who authorized your app. These enable OBF token support for joining external meetings.

### Credential States

v2 tracks credential health:

- **active**: Credential is working and can be used
- **invalid**: Credential has failed (e.g., tokens revoked, refresh failed)

When a credential becomes invalid, `last_error_message` and `last_error_at` provide debugging information.

### Security

All credentials are encrypted at rest using AES-256-GCM. Client secrets and OAuth tokens are never returned in API responses—only credential IDs and metadata.

## FAQ

<Accordions type="single">

<Accordion title="Can I migrate my v1 Zoom OAuth connections to v2?">
Yes, but you'll need to create new credentials in v2 using the `/v2/zoom-credentials` endpoint. We recommend having users re-authorize to ensure fresh tokens.
</Accordion>

<Accordion title="Do I need to change my Zoom app configuration?">
No, your existing Zoom app works with v2. The scopes and settings remain the same.
</Accordion>

<Accordion title="What happens if a credential becomes invalid?">
Bots using that credential will fail to join meetings. You'll see the error in the credential's `last_error_message` field and in the bot's failure webhook.
</Accordion>

<Accordion title="Can I use both v1 and v2 APIs simultaneously?">
Yes, during migration you can use both APIs. However, credentials are not shared between v1 and v2—you'll need to set them up separately.
</Accordion>

</Accordions>

## Related Resources

- [Zoom App Setup](/docs/api/getting-started/zoom/app-setup) — Create a Zoom app in the Marketplace (same for v1 and v2)
- [Sending a Bot](/docs/api-v2/getting-started/sending-a-bot) — Basic bot creation in v2
- [Zoom's OBF Blog Post](https://developers.zoom.us/blog/transition-to-obf-token-meetingsdk-apps/) — Official announcement
- [Zoom's OBF FAQ](https://developers.zoom.us/docs/meeting-sdk/obf-faq/) — Detailed Q&A from Zoom


---

## Building OAuth Consent Flow

Step-by-step guide for implementing Zoom OAuth consent in your application for v2

### Source: ./content/docs/api-v2/authenticated-bots/zoom/oauth-consent-flow.mdx


# Building OAuth Consent Flow

To use OBF tokens with the v2 Credentials API, your users need to authorize your Zoom app. This guide walks through implementing the OAuth consent flow in your application.

## Overview

The OAuth flow has three steps:

```
User clicks "Connect Zoom" → Redirected to Zoom → Authorizes → Redirected back with code → You exchange code for credential
```

In v2, you exchange the authorization code directly via the Credentials API, which handles token exchange and secure storage.

## Prerequisites

Before implementing the OAuth flow:

1. Create a Zoom app with OAuth enabled (see [Zoom App Setup](/docs/api/getting-started/zoom/app-setup))
2. Add the required scopes: `user:read:token`, `user:read:user`, `user:read:zak`
3. Configure a redirect URI in your Zoom app settings
4. Have your Zoom Client ID and Client Secret ready

## Step 1: Build the Authorization URL

Create a link that sends users to Zoom's authorization page:

```
https://zoom.us/oauth/authorize?response_type=code&client_id={CLIENT_ID}&redirect_uri={REDIRECT_URI}
```

### Required Parameters

| Parameter | Description |
|-----------|-------------|
| `response_type` | Always `code` |
| `client_id` | Your Zoom app's Client ID |
| `redirect_uri` | Where Zoom sends the user after authorization (must match your app settings exactly) |

### Optional Parameters

| Parameter | Description |
|-----------|-------------|
| `state` | Random string to prevent CSRF attacks. Verify this matches when the user returns. |

### Example Implementation

<Tabs items={['React', 'Next.js', 'Node.js']}>
  <Tab value="React">
    ```jsx title="ConnectZoomButton.jsx"
    function ConnectZoomButton() {
      const handleConnect = () => {
        const params = new URLSearchParams({
          response_type: "code",
          client_id: process.env.REACT_APP_ZOOM_CLIENT_ID,
          redirect_uri: `${window.location.origin}/oauth/zoom/callback`,
          state: crypto.randomUUID(), // Store this to verify later
        });

        window.location.href = `https://zoom.us/oauth/authorize?${params}`;
      };

      return (
        <button onClick={handleConnect}>
          Connect Zoom Account
        </button>
      );
    }
    ```
  </Tab>
  <Tab value="Next.js">
    ```tsx title="app/connect-zoom/page.tsx"
    import { redirect } from "next/navigation";
    import { cookies } from "next/headers";

    export default function ConnectZoomPage() {
      async function connectZoom() {
        "use server";

        const state = crypto.randomUUID();

        // Store state in cookie for verification
        cookies().set("zoom_oauth_state", state, {
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          maxAge: 600, // 10 minutes
        });

        const params = new URLSearchParams({
          response_type: "code",
          client_id: process.env.ZOOM_CLIENT_ID!,
          redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/oauth/zoom/callback`,
          state,
        });

        redirect(`https://zoom.us/oauth/authorize?${params}`);
      }

      return (
        <form action={connectZoom}>
          <button type="submit">Connect Zoom Account</button>
        </form>
      );
    }
    ```
  </Tab>
  <Tab value="Node.js">
    ```javascript title="routes/zoom.js"
    const express = require("express");
    const crypto = require("crypto");
    const router = express.Router();

    router.get("/connect", (req, res) => {
      const state = crypto.randomUUID();

      // Store state in session for verification
      req.session.zoomOAuthState = state;

      const params = new URLSearchParams({
        response_type: "code",
        client_id: process.env.ZOOM_CLIENT_ID,
        redirect_uri: `${process.env.APP_URL}/oauth/zoom/callback`,
        state,
      });

      res.redirect(`https://zoom.us/oauth/authorize?${params}`);
    });

    module.exports = router;
    ```
  </Tab>
</Tabs>

## Step 2: Handle the Callback

After the user authorizes (or denies), Zoom redirects to your redirect URI with query parameters:

**Success:**
```
https://your-app.com/oauth/zoom/callback?code=AUTHORIZATION_CODE&state=YOUR_STATE
```

**User Denied:**
```
https://your-app.com/oauth/zoom/callback?error=access_denied
```

### Callback Handler

<Tabs items={['Next.js', 'Express', 'Python']}>
  <Tab value="Next.js">
    ```tsx title="app/oauth/zoom/callback/route.ts"
    import { cookies } from "next/headers";
    import { redirect } from "next/navigation";
    import { NextRequest } from "next/server";

    export async function GET(request: NextRequest) {
      const searchParams = request.nextUrl.searchParams;
      const code = searchParams.get("code");
      const state = searchParams.get("state");
      const error = searchParams.get("error");

      // Handle user denial
      if (error) {
        redirect("/settings?error=zoom_denied");
      }

      // Verify state to prevent CSRF
      const storedState = cookies().get("zoom_oauth_state")?.value;
      if (state !== storedState) {
        redirect("/settings?error=invalid_state");
      }

      // Clear the state cookie
      cookies().delete("zoom_oauth_state");

      // Exchange code for credential via Meeting BaaS
      const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-meeting-baas-api-key": process.env.MEETING_BAAS_API_KEY!,
        },
        body: JSON.stringify({
          name: `User ${userId}`, // Get from your session
          client_id: process.env.ZOOM_CLIENT_ID,
          client_secret: process.env.ZOOM_CLIENT_SECRET,
          authorization_code: code,
          redirect_uri: `${process.env.NEXT_PUBLIC_APP_URL}/oauth/zoom/callback`,
        }),
      });

      if (!response.ok) {
        console.error("Failed to create credential:", await response.text());
        redirect("/settings?error=zoom_exchange_failed");
      }

      const { data } = await response.json();

      // Store the credential_id, zoom_user_id, and zoom_email in your database
      await saveZoomCredential(userId, {
        credentialId: data.credential_id,
        zoomUserId: data.zoom_user_id,
        zoomEmail: data.zoom_email, // shows the user which Zoom account is connected
      });

      redirect("/settings?success=zoom_connected");
    }
    ```
  </Tab>
  <Tab value="Express">
    ```javascript title="routes/zoom.js"
    router.get("/callback", async (req, res) => {
      const { code, state, error } = req.query;

      // Handle user denial
      if (error) {
        return res.redirect("/settings?error=zoom_denied");
      }

      // Verify state
      if (state !== req.session.zoomOAuthState) {
        return res.redirect("/settings?error=invalid_state");
      }

      delete req.session.zoomOAuthState;

      try {
        // Exchange code for credential via Meeting BaaS
        const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": process.env.MEETING_BAAS_API_KEY,
          },
          body: JSON.stringify({
            name: `User ${req.user.id}`,
            client_id: process.env.ZOOM_CLIENT_ID,
            client_secret: process.env.ZOOM_CLIENT_SECRET,
            authorization_code: code,
            redirect_uri: `${process.env.APP_URL}/oauth/zoom/callback`,
          }),
        });

        if (!response.ok) {
          throw new Error(await response.text());
        }

        const { data } = await response.json();

        // Save to your database
        await db.user.update({
          where: { id: req.user.id },
          data: {
            zoomCredentialId: data.credential_id,
            zoomUserId: data.zoom_user_id,
            zoomEmail: data.zoom_email,
          },
        });

        res.redirect("/settings?success=zoom_connected");
      } catch (err) {
        console.error("Zoom OAuth error:", err);
        res.redirect("/settings?error=zoom_exchange_failed");
      }
    });
    ```
  </Tab>
  <Tab value="Python">
    ```python title="routes/zoom.py"
    from flask import Flask, request, redirect, session
    import requests

    @app.route("/oauth/zoom/callback")
    def zoom_callback():
        code = request.args.get("code")
        state = request.args.get("state")
        error = request.args.get("error")

        # Handle user denial
        if error:
            return redirect("/settings?error=zoom_denied")

        # Verify state
        if state != session.get("zoom_oauth_state"):
            return redirect("/settings?error=invalid_state")

        del session["zoom_oauth_state"]

        # Exchange code for credential via Meeting BaaS
        response = requests.post(
            "https://api.meetingbaas.com/v2/zoom-credentials",
            headers={
                "Content-Type": "application/json",
                "x-meeting-baas-api-key": os.environ["MEETING_BAAS_API_KEY"],
            },
            json={
                "name": f"User {current_user.id}",
                "client_id": os.environ["ZOOM_CLIENT_ID"],
                "client_secret": os.environ["ZOOM_CLIENT_SECRET"],
                "authorization_code": code,
                "redirect_uri": f"{os.environ['APP_URL']}/oauth/zoom/callback",
            },
        )

        if not response.ok:
            print(f"Zoom OAuth error: {response.text}")
            return redirect("/settings?error=zoom_exchange_failed")

        data = response.json()["data"]

        # Save to your database
        current_user.zoom_credential_id = data["credential_id"]
        current_user.zoom_user_id = data["zoom_user_id"]
        current_user.zoom_email = data["zoom_email"]
        db.session.commit()

        return redirect("/settings?success=zoom_connected")
    ```
  </Tab>
</Tabs>

## Step 3: Use the Credential

Once saved, use the `credential_id` when creating bots:

```python
response = requests.post(
    "https://api.meetingbaas.com/v2/bots",
    headers={
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
    },
    json={
        "bot_name": "Recording Bot",
        "meeting_url": meeting_url,
        "zoom_config": {
            "credential_id": user.zoom_credential_id
        }
    }
)
```

## Complete Example: Express.js

Here's a full working example:

```javascript title="server.js"
const express = require("express");
const session = require("express-session");
const crypto = require("crypto");

const app = express();

app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
}));

// Start OAuth flow
app.get("/connect-zoom", (req, res) => {
  if (!req.user) {
    return res.redirect("/login");
  }

  const state = crypto.randomUUID();
  req.session.zoomOAuthState = state;

  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.ZOOM_CLIENT_ID,
    redirect_uri: `${process.env.APP_URL}/oauth/zoom/callback`,
    state,
  });

  res.redirect(`https://zoom.us/oauth/authorize?${params}`);
});

// Handle callback
app.get("/oauth/zoom/callback", async (req, res) => {
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect("/settings?error=zoom_denied");
  }

  if (!req.session.zoomOAuthState || state !== req.session.zoomOAuthState) {
    return res.redirect("/settings?error=invalid_state");
  }

  delete req.session.zoomOAuthState;

  try {
    const response = await fetch("https://api.meetingbaas.com/v2/zoom-credentials", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": process.env.MEETING_BAAS_API_KEY,
      },
      body: JSON.stringify({
        name: `${req.user.email} - Zoom`,
        client_id: process.env.ZOOM_CLIENT_ID,
        client_secret: process.env.ZOOM_CLIENT_SECRET,
        authorization_code: code,
        redirect_uri: `${process.env.APP_URL}/oauth/zoom/callback`,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Meeting BaaS error:", errorText);
      return res.redirect("/settings?error=exchange_failed");
    }

    const { data } = await response.json();

    // Save credential info to your database
    await updateUser(req.user.id, {
      zoomCredentialId: data.credential_id,
      zoomUserId: data.zoom_user_id,
      zoomEmail: data.zoom_email,
      zoomConnected: true,
    });

    res.redirect("/settings?success=zoom_connected");
  } catch (err) {
    console.error("OAuth error:", err);
    res.redirect("/settings?error=unknown");
  }
});

// Disconnect Zoom
app.post("/disconnect-zoom", async (req, res) => {
  if (!req.user?.zoomCredentialId) {
    return res.redirect("/settings");
  }

  try {
    await fetch(
      `https://api.meetingbaas.com/v2/zoom-credentials/${req.user.zoomCredentialId}`,
      {
        method: "DELETE",
        headers: {
          "x-meeting-baas-api-key": process.env.MEETING_BAAS_API_KEY,
        },
      }
    );

    await updateUser(req.user.id, {
      zoomCredentialId: null,
      zoomUserId: null,
      zoomConnected: false,
    });

    res.redirect("/settings?success=zoom_disconnected");
  } catch (err) {
    console.error("Disconnect error:", err);
    res.redirect("/settings?error=disconnect_failed");
  }
});

app.listen(3000);
```

## UI Recommendations

### Connect Button States

Show different UI based on connection status:

```jsx
function ZoomConnection({ user }) {
  if (user.zoomConnected) {
    return (
      <div className="connection-card connected">
        <ZoomIcon />
        <div>
          <h3>Zoom Connected</h3>
          <p>Connected as {user.zoomEmail}</p>
        </div>
        <form action="/disconnect-zoom" method="POST">
          <button type="submit" className="btn-secondary">
            Disconnect
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="connection-card">
      <ZoomIcon />
      <div>
        <h3>Connect Zoom</h3>
        <p>Allow recording bots to join your Zoom meetings</p>
      </div>
      <a href="/connect-zoom" className="btn-primary">
        Connect
      </a>
    </div>
  );
}
```

### Error Messages

Show user-friendly messages for common errors:

| Error | User Message |
|-------|--------------|
| `zoom_denied` | "You declined to connect your Zoom account. You can try again anytime." |
| `invalid_state` | "Something went wrong. Please try connecting again." |
| `exchange_failed` | "We couldn't complete the connection. Please try again or contact support." |

### Credential Health

Monitor credential state and prompt re-authorization when needed:

```jsx
function ZoomConnectionStatus({ credential }) {
  if (credential.state === "invalid") {
    return (
      <div className="alert warning">
        <p>
          Your Zoom connection needs to be refreshed.
          <a href="/connect-zoom">Reconnect</a>
        </p>
        <small>Error: {credential.lastErrorMessage}</small>
      </div>
    );
  }

  return <p className="text-success">Connected and working</p>;
}
```

## Security Best Practices

### State Parameter

Always use the `state` parameter to prevent CSRF attacks:

1. Generate a random string before redirecting to Zoom
2. Store it in the session (server-side)
3. Verify it matches when the user returns
4. Reject the callback if it doesn't match

### Secure Cookie Settings

When storing state in cookies:

```javascript
cookies().set("zoom_oauth_state", state, {
  httpOnly: true,     // Not accessible via JavaScript
  secure: true,       // HTTPS only
  sameSite: "lax",    // CSRF protection
  maxAge: 600,        // 10 minute expiry
});
```

### Redirect URI Validation

The `redirect_uri` must exactly match what's registered in your Zoom app, including:
- Protocol (https://)
- Domain
- Port (if non-standard)
- Path
- Trailing slash (or lack thereof)

## Error Handling

### Authorization Code Expired

Authorization codes are valid for approximately 10 minutes. If the exchange fails with "invalid_grant", the code has expired. Prompt the user to try again.

### Redirect URI Mismatch

If you see "redirect_uri_mismatch", verify:
1. The URI in your code matches your Zoom app settings
2. No trailing slash differences
3. No http vs https differences

### User Revoked Access

If a user revokes your app in their Zoom settings, the credential becomes invalid. Handle this gracefully:

1. Check credential state before creating bots
2. If invalid, prompt re-authorization
3. Delete the old credential after successful re-auth

## FAQ

<Accordions type="single">

<Accordion title="Can I use the same redirect URI for development and production?">
No, use environment-specific URIs. Add both to your Zoom app's allowed redirect URIs.
</Accordion>

<Accordion title="What if the user has multiple Zoom accounts?">
They'll authorize with whichever account they're logged into. The credential response includes `zoom_email` and `zoom_display_name` (captured from Zoom's `/users/me` API at OAuth time, requires the `user:read:user` scope) — surface these in your UI so the user can verify which Zoom account is connected and disconnect/reconnect if it's the wrong one.
</Accordion>

<Accordion title="How do I handle re-authorization?">
When creating a new credential for an existing Zoom user, the old credential becomes orphaned. Delete it after successful re-auth to avoid confusion.
</Accordion>

<Accordion title="Can I customize what users see on Zoom's authorization page?">
Limited customization is available in your Zoom app settings (app name, icon, description).
</Accordion>

</Accordions>

## Next Steps

- [Zoom Credentials API](/docs/api-v2/authenticated-bots/zoom/credentials) — Manage stored credentials
- [OBF Token Support](/docs/api-v2/authenticated-bots/zoom/obf-tokens) — Use credentials for external meetings
- [Sending a Bot](/docs/api-v2/getting-started/sending-a-bot) — Create bots with Zoom credentials


---

## OBF Token Support

Configure OBF (On Behalf Of) tokens for Zoom bots joining external meetings in v2

### Source: ./content/docs/api-v2/authenticated-bots/zoom/obf-tokens.mdx


# Zoom OBF Token Support

Starting **March 2, 2026**, Zoom requires Meeting SDK applications to use On Behalf Of (OBF) tokens when joining meetings they did not create. This page explains what OBF tokens are, who needs them, and how to implement them with the v2 API.

<Callout type="warn">
**Deadline:** March 2, 2026. After this date, bots joining external Zoom meetings without OBF tokens will fail to join. See [Zoom's official announcement](https://developers.zoom.us/blog/transition-to-obf-token-meetingsdk-apps/).
</Callout>

## What is an OBF Token?

An OBF (On Behalf Of) token is a Zoom authorization token that proves a specific Zoom user has authorized your bot to join meetings on their behalf.

**Key characteristics:**

- **User-specific**: Each token is tied to a particular Zoom user who authorized your app
- **Short-lived**: Tokens should be fetched close to when they are needed
- **Meeting SDK only**: Zoom web SDK, iOS SDK, Android SDK, Windows SDK, Linux SDK—all require OBF
- **Authorized user presence**: The user who authorized the token must be present in the meeting

<Callout>
**Authorized User Presence:** When using OBF tokens, the Zoom user who authorized your app must be in the meeting. If they leave, the bot is disconnected. This is a Zoom platform requirement.
</Callout>

## Who Needs OBF Tokens?

### You NEED OBF tokens if:

- Your bots join Zoom meetings created by people **outside** your Zoom organization
- You're building a product where customers request meeting recordings
- You use Meeting BaaS as infrastructure for a service where end users have their own Zoom accounts
- Any scenario where the meeting host is not part of your Zoom account

### You do NOT need OBF tokens if:

- Your bots only join meetings **within** your own Zoom account/organization
- You use your own [SDK credentials](/docs/api-v2/authenticated-bots/zoom/credentials#app-only-credentials) (makes all meetings "internal")
- You only use Google Meet or Microsoft Teams bots

## Four Integration Options

The v2 API supports four ways to provide OBF tokens via the `zoom_config` object:

| Option | Parameter | Best For |
|--------|-----------|----------|
| **Stored Credential** | `credential_id` | Most users—set up once, fully managed |
| **User ID Lookup** | `credential_user_id` | When you store Zoom user IDs in your system |
| **Direct Token** | `obf_token` | Testing, or existing OAuth infrastructure |
| **Token URL** | `obf_token_url` | Keep credentials on your infrastructure |

---

## Option 1: Stored Credential (Recommended)

Store the user's OAuth tokens via the [Credentials API](/docs/api-v2/authenticated-bots/zoom/credentials), then reference the credential when creating bots.

**How it works:**
1. User completes OAuth consent flow → you receive authorization code
2. Create a credential with the authorization code → Meeting BaaS stores encrypted tokens
3. When creating bots, pass `credential_id` → we fetch fresh OBF token automatically

### Step 1: Create OAuth Credential

After the user authorizes your app:

```bash
curl -X POST "https://api.meetingbaas.com/v2/zoom-credentials" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "name": "John Doe - Acme Corp",
           "client_id": "YOUR_ZOOM_CLIENT_ID",
           "client_secret": "YOUR_ZOOM_CLIENT_SECRET",
           "authorization_code": "AUTHORIZATION_CODE_FROM_ZOOM",
           "redirect_uri": "https://your-app.com/oauth/callback"
         }'
```

**Response:**

```json
{
  "success": true,
  "data": {
    "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901",
    "zoom_user_id": "SeJwoMGwTCu52501SbDC0Q",
    "credential_type": "user",
    "state": "active",
    ...
  }
}
```

### Step 2: Create Bots with Credential

<Tabs items={['cURL', 'Python', 'JavaScript']}>
  <Tab value="cURL">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/bots" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "bot_name": "Recording Bot",
               "meeting_url": "https://zoom.us/j/123456789",
               "zoom_config": {
                 "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901"
               }
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.post(
        "https://api.meetingbaas.com/v2/bots",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "bot_name": "Recording Bot",
            "meeting_url": "https://zoom.us/j/123456789",
            "zoom_config": {
                "credential_id": "b2c3d4e5-f6a7-8901-bcde-f12345678901"
            }
        }
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const response = await fetch("https://api.meetingbaas.com/v2/bots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        bot_name: "Recording Bot",
        meeting_url: "https://zoom.us/j/123456789",
        zoom_config: {
          credential_id: "b2c3d4e5-f6a7-8901-bcde-f12345678901",
        },
      }),
    });
    console.log(await response.json());
    ```
  </Tab>
</Tabs>

**What happens:**
1. Bot is queued to join
2. At join time, we fetch a fresh OBF token using the stored OAuth tokens
3. Bot joins the meeting on behalf of the authorized user

**Pros:**
- Fully automated after initial setup
- Token always fresh (fetched at join time)
- Automatic token refresh handling
- Error tracking via credential state

**Cons:**
- Requires building OAuth consent flow for users
- OAuth credentials stored in Meeting BaaS

---

## Option 2: User ID Lookup

If you store Zoom user IDs in your database, you can look up credentials by user ID instead of credential ID.

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_user_id": "SeJwoMGwTCu52501SbDC0Q"
  }
}
```

Meeting BaaS finds the stored credential matching this Zoom user ID and uses it to fetch the OBF token.

**Pros:**
- Simpler integration if you already track Zoom user IDs
- No need to store credential UUIDs

**Cons:**
- Slightly slower (lookup required)
- Fails if multiple credentials exist for the same Zoom user ID

---

## Option 3: Direct Token

Fetch the OBF token yourself and pass it directly.

<Tabs items={['cURL', 'Python', 'JavaScript']}>
  <Tab value="cURL">
    ```bash
    # First, get the OBF token from Zoom
    OBF_TOKEN=$(curl -s "https://api.zoom.us/v2/users/me/token?type=onbehalf" \
         -H "Authorization: Bearer YOUR_USER_ACCESS_TOKEN" | jq -r .token)

    # Then, create bot with the token
    curl -X POST "https://api.meetingbaas.com/v2/bots" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "bot_name": "Recording Bot",
               "meeting_url": "https://zoom.us/j/123456789",
               "zoom_config": {
                 "obf_token": "'"$OBF_TOKEN"'"
               }
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    # First, fetch OBF token from Zoom
    zoom_response = requests.get(
        "https://api.zoom.us/v2/users/me/token?type=onbehalf",
        headers={"Authorization": f"Bearer {user_access_token}"}
    )
    obf_token = zoom_response.json()["token"]

    # Then, create bot with the token
    response = requests.post(
        "https://api.meetingbaas.com/v2/bots",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "bot_name": "Recording Bot",
            "meeting_url": "https://zoom.us/j/123456789",
            "zoom_config": {
                "obf_token": obf_token
            }
        }
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    // First, fetch OBF token from Zoom
    const zoomResponse = await fetch(
      "https://api.zoom.us/v2/users/me/token?type=onbehalf",
      { headers: { Authorization: `Bearer ${userAccessToken}` } }
    );
    const { token: obfToken } = await zoomResponse.json();

    // Then, create bot with the token
    const response = await fetch("https://api.meetingbaas.com/v2/bots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        bot_name: "Recording Bot",
        meeting_url: "https://zoom.us/j/123456789",
        zoom_config: {
          obf_token: obfToken,
        },
      }),
    });
    console.log(await response.json());
    ```
  </Tab>
</Tabs>

**Pros:**
- Full control over token lifecycle
- No credentials stored in Meeting BaaS

**Cons:**
- You manage OAuth token storage and refresh
- Token may expire if there's delay before bot joins
- Must fetch fresh token for each request

**Best for:** Testing, debugging, or when you already have Zoom OAuth infrastructure.

---

## Option 4: Token URL

Host an endpoint that returns OBF tokens. The bot calls your endpoint at join time.

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "obf_token_url": "https://your-api.com/zoom/obf-token"
  }
}
```

### Parameters Passed to Your Endpoint

When the bot calls your endpoint, it appends query parameters:

| Parameter | Description |
|-----------|-------------|
| `bot_id` | The Meeting BaaS bot ID (UUID) |
| `extra` | URL-encoded JSON of the `extra` data from the bot request |

**Example request to your endpoint:**

```
GET https://your-api.com/zoom/obf-token?bot_id=abc-123-def&extra=%7B%22user_id%22%3A%22usr_456%22%7D
```

### Your Endpoint Requirements

- Accept GET requests
- Return the OBF token as plain text (ASCII, not JSON)
- Respond within 15 seconds (timeout)
- Handle OAuth token refresh internally

### Example Endpoint Implementation

```python title="your_endpoint.py"
from flask import Flask, request
import requests
import json

app = Flask(__name__)

@app.route("/zoom/obf-token")
def get_obf_token():
    # Parse identifiers from query params
    bot_id = request.args.get("bot_id")
    extra_str = request.args.get("extra", "{}")
    extra = json.loads(extra_str)
    user_id = extra.get("user_id")

    # Look up stored OAuth credentials for this user
    access_token = get_stored_access_token(user_id)

    # Refresh if expired
    if is_expired(access_token):
        access_token = refresh_access_token(user_id)

    # Fetch OBF token from Zoom
    response = requests.get(
        "https://api.zoom.us/v2/users/me/token?type=onbehalf",
        headers={"Authorization": f"Bearer {access_token}"}
    )

    # Return raw token (not JSON)
    return response.json()["token"]
```

**Pros:**
- Token always fresh (fetched at join time)
- Credentials stay on your infrastructure

**Cons:**
- You must host and maintain an endpoint
- You must implement OAuth token storage and refresh

---

## App Attribution (Active Apps Notifier)

When using OBF tokens, the bot's **SDK credentials** determine which app name appears in Zoom's [Active Apps Notifier (AAN)](https://developers.zoom.us/docs/meeting-sdk/ui-notices/#active-apps-notifier-aan-use-case) — the notice shown to all participants identifying which app is accessing meeting content.

### How Each Option Affects AAN

| Option | AAN Shows | Why |
|--------|-----------|-----|
| **Stored Credential** (`credential_id`) | **Your app name** | Your SDK credentials are stored in the credential |
| **User ID Lookup** (`credential_user_id`) | **Your app name** | Resolved credential includes your SDK credentials |
| **Direct Token** (`obf_token`) only | "Meeting Baas" | No SDK credentials provided — falls back to defaults |
| **Token URL** (`obf_token_url`) only | "Meeting Baas" | No SDK credentials provided — falls back to defaults |

### Fixing AAN for Direct Token or Token URL

If you use `obf_token` or `obf_token_url` and need the AAN to display your app name, combine it with a stored **app-only credential**:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "obf_token_url": "https://your-api.com/zoom/obf-token"
  }
}
```

The stored credential provides your SDK keys for AAN attribution, while your endpoint continues handling OBF token generation. See [Zoom Credentials](/docs/api-v2/authenticated-bots/zoom/credentials#active-apps-notifier-aan-attribution) for how to create an app-only credential.

<Callout type="warn">
**Zoom Marketplace Requirement:** During review, Zoom requires the AAN to show your app name. If you're going through Marketplace review, the reviewer may flag this if your bot requests don't include a stored credential. See [Zoom's AAN documentation](https://developers.zoom.us/docs/meeting-sdk/ui-notices/#active-apps-notifier-aan-use-case).
</Callout>

## Bot Behavior with OBF Tokens

### Authorized User Not Yet in Meeting

When the bot joins with an OBF token and the authorized user hasn't joined yet:

1. Bot attempts to join
2. Zoom returns "authorized user not in meeting"
3. Bot retries every 30 seconds
4. Once the user joins, bot enters successfully
5. If user doesn't join within timeout, bot exits with error

Configure the timeout:

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "..."
  },
  "timeout_config": {
    "waiting_room_timeout": 300
  }
}
```

### Authorized User Leaves Meeting

If the authorized user leaves while the bot is active:

1. Zoom terminates the SDK session
2. Bot stops recording
3. Bot uploads any recorded content
4. Completion webhook is sent
5. Bot exits

This is a Zoom requirement and cannot be changed.

## Error Codes

| Error Code | Meaning | Resolution |
|------------|---------|------------|
| `ZOOM_ACCESS_TOKEN_ERROR` | Failed to fetch or use OBF token | Check credential state, verify OAuth tokens |
| `SDK_AUTH_FAILED` | SDK authentication failed | Verify SDK credentials or OBF token validity |
| `WAITING_FOR_HOST_TIMEOUT` | Authorized user didn't join in time | Increase timeout or ensure user joins promptly |
| `CANNOT_JOIN_MEETING` | Generic join failure | Could be invalid token, meeting ended, or meeting doesn't exist |

### Credential-Specific Errors

When using stored credentials, check the credential's error state:

```bash
curl "https://api.meetingbaas.com/v2/zoom-credentials/b2c3d4e5-f6a7-8901-bcde-f12345678901" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

If `state` is `invalid`, the `last_error_message` explains what went wrong.

## Required Scopes

Your Zoom app needs these scopes for OBF tokens:

| Scope | Purpose | Required? |
|-------|---------|-----------|
| `user:read:zak` | Auto-added when enabling Meeting SDK | Yes (auto) |
| `user:read:token` | Fetch OBF tokens | Yes |
| `user:read:user` | Get Zoom user profile | Yes (for stored credentials) |

See [Zoom App Setup](/docs/api/getting-started/zoom/app-setup) for adding scopes.

## Migration Checklist

<Steps>
<Step>
### Determine if You Need OBF Tokens

Do your bots join meetings hosted by external Zoom accounts? If yes, you need OBF tokens. If only internal meetings, use [app-only credentials](/docs/api-v2/authenticated-bots/zoom/credentials#app-only-credentials).

</Step>

<Step>
### Configure Your Zoom App

Ensure your Zoom app has `user:read:token` and `user:read:user` scopes. See [Zoom App Setup](/docs/api/getting-started/zoom/app-setup).

</Step>

<Step>
### Choose an Integration Option

- **Option 1 (Stored Credential)**: Recommended for most users
- **Option 2 (User ID Lookup)**: If you track Zoom user IDs
- **Option 3 (Direct Token)**: For testing or existing OAuth
- **Option 4 (Token URL)**: Keep credentials on your infrastructure

</Step>

<Step>
### Implement OAuth Consent Flow

Build a "Connect Zoom" button for your users. See [OAuth Consent Flow](/docs/api-v2/authenticated-bots/zoom/oauth-consent-flow).

</Step>

<Step>
### Update Bot Creation Requests

Add `zoom_config` with your chosen option to bot requests.

</Step>

<Step>
### Test Before March 2, 2026

Test with real Zoom meetings before the enforcement date.

</Step>
</Steps>

## FAQ

<Accordions type="single">

<Accordion title="What happens if I don't implement OBF tokens by March 2, 2026?">
Bots joining external Zoom meetings will fail. You'll receive a join failure error. Internal meetings with SDK credentials are not affected.
</Accordion>

<Accordion title="Can one OBF token be used for multiple meetings?">
Yes, OBF tokens are not meeting-specific when fetched without specifying a meeting number.
</Accordion>

<Accordion title="Do Google Meet and Teams bots need OBF tokens?">
No, OBF tokens are Zoom-specific.
</Accordion>

<Accordion title="What if the authorized user's Zoom account is deactivated?">
The stored credential becomes invalid. The user would need to re-authorize your app.
</Accordion>

<Accordion title="Is there an alternative for continuous recording without user presence?">
Zoom is developing Real-Time Media Streams (RTMS) for this use case. We're working on RTMS support, but it has different constraints and capabilities.
</Accordion>

<Accordion title="How does v2 differ from v1 for OBF tokens?">
v2 introduces the Credentials API for secure token storage, the `zoom_config` object for cleaner configuration, and better error tracking with credential states.
</Accordion>

</Accordions>

## Resources

- [Zoom Credentials API](/docs/api-v2/authenticated-bots/zoom/credentials) — Store and manage credentials
- [OAuth Consent Flow](/docs/api-v2/authenticated-bots/zoom/oauth-consent-flow) — Build user authorization
- [Zoom App Setup](/docs/api/getting-started/zoom/app-setup) — Create your Zoom app
- [Zoom's OBF Blog Post](https://developers.zoom.us/blog/transition-to-obf-token-meetingsdk-apps/) — Official announcement
- [Zoom's OBF FAQ](https://developers.zoom.us/docs/meeting-sdk/obf-faq/) — Detailed Q&A from Zoom
- [Zoom Token API](https://developers.zoom.us/docs/api/rest/reference/user/methods/#operation/userToken) — Zoom's token endpoint


---

## Batch Operations

Learn how to create multiple bots in a single request

### Source: ./content/docs/api-v2/batch-operations.mdx


Batch operations allow you to create multiple bots in a single API request. This is useful for bulk operations and reduces the number of API calls needed.

## Creating Multiple Bots

To create multiple bots at once, use the batch endpoint:

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots/batch" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '[
           {
             "meeting_url": "https://meet.google.com/abc-defg-hij",
             "bot_name": "Bot 1",
             "recording_mode": "speaker_view"
           },
           {
             "meeting_url": "https://zoom.us/j/123456789",
             "bot_name": "Bot 2",
             "recording_mode": "gallery_view"
           }
         ]'
```

## Response Format

The batch endpoint returns a response with both successful and failed items:

```json
{
  "success": true,
  "data": {
    "success": [
      {
        "index": 0,
        "bot_id": "123e4567-e89b-12d3-a456-426614174000",
        "extra": null
      }
    ],
    "errors": [
      {
        "index": 1,
        "code": "INSUFFICIENT_TOKENS",
        "message": "Insufficient tokens. Available: 0, Required: 0.5",
        "details": null,
        "extra": null
      }
    ]
  }
}
```

## Partial Success

Batch operations support **partial success**. This means:

- Some bots may be created successfully while others fail
- Each item is processed independently
- Errors for one item don't prevent other items from being processed
- The response includes both successful and failed items with their original indices

## Error Handling

Each item in the batch is validated and processed individually. Common errors include:

- `INSUFFICIENT_TOKENS`: Not enough tokens to create the bot
- `DAILY_BOT_CAP_REACHED`: Daily bot creation limit reached
- `BOT_ALREADY_EXISTS`: A bot already exists for this meeting URL (if `allow_multiple_bots` is `false`)
- `INVALID_MEETING_PLATFORM`: Could not determine meeting platform from URL
- `VALIDATION_ERROR`: Request validation failed

## Use Cases

Batch operations are ideal for:

- Bulk bot creation for multiple meetings
- Scheduled bot creation for recurring events
- Migrating bots from another system
- Creating test bots in bulk

## Batch Size Limits

- **Minimum**: 1 bot per batch
- **Maximum**: 100 bots per batch

If you exceed 100 items, the request will fail with a validation error.

## Best Practices

1. **Validate data before batching**: Ensure all meeting URLs and configurations are valid
2. **Handle partial success**: Always check both `success` and `errors` arrays in the response
3. **Use appropriate batch sizes**: Consider processing in batches of 10-50 items for better error handling and easier debugging
4. **Monitor token balance**: Ensure you have sufficient tokens for all bots in the batch
5. **Check daily bot cap**: Make sure you won't exceed your daily bot creation limit

## Scheduled Bot Batch

You can also create multiple scheduled bots in a single request:

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots/scheduled/batch" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '[
           {
             "meeting_url": "https://meet.google.com/abc-defg-hij",
             "bot_name": "Scheduled Bot 1",
             "join_at": "2025-01-20T14:00:00Z"
           },
           {
             "meeting_url": "https://zoom.us/j/123456789",
             "bot_name": "Scheduled Bot 2",
             "join_at": "2025-01-20T15:00:00Z"
           }
         ]'
```

## Token Reservation

Tokens are reserved individually for each bot in the batch. If one bot fails due to insufficient tokens, other bots in the batch may still succeed if tokens are available.

## Daily Bot Cap

The daily bot cap is checked for each bot individually. If you're creating 100 bots but your daily cap is 75, the first 75 will succeed and the remaining 25 will fail with `DAILY_BOT_CAP_REACHED`.



---

## Community & Support

Get help and connect with the Meeting BaaS community

### Source: ./content/docs/api-v2/community-and-support.mdx


Need help? We're here for you!

## Support Channels

- **Support Center**: Visit [Support center](https://dashboard.meetingbaas.com/support-center) to create and manage support tickets, view ticket status, and track your support requests
- **Discord**: Join our [Discord community](https://discord.com/invite/dsvFgDTr6c) for real-time support and discussions
- **Email**: Contact us at support@meetingbaas.com
- **Documentation**: Browse our comprehensive documentation

## Resources

- **API Reference**: Complete API documentation with examples
- **Getting Started Guides**: Step-by-step tutorials
- **Webhooks Guide**: Learn about webhook events and configuration
- **Examples**: Code samples in multiple languages

## Contributing

Found an issue or have a suggestion? We welcome contributions!

- Open an issue on GitHub
- Submit a pull request
- Share feedback in our Discord

## Status

Check our status page for real-time system status and incident updates.



---

## Deduplication & Rate Limiting

Learn about duplicate bot prevention and rate limiting in Meeting BaaS v2

### Source: ./content/docs/api-v2/deduplication-rate-limiting.mdx


Meeting BaaS v2 includes built-in protection against duplicate bots and rate limiting to ensure fair usage.

## Deduplication

Deduplication prevents multiple bots from joining the same meeting within a short time window.

### How It Works

By default, when you create a bot with `allow_multiple_bots: false`, the system:

1. Checks if a bot already exists for the same meeting URL within the last 5 minutes
2. If a bot exists, the request fails with `BOT_ALREADY_EXISTS`
3. If no bot exists, a lock is acquired and the bot is created

### Lock Duration

The deduplication lock lasts for **5 minutes**. After this time, you can create another bot for the same meeting URL.

### Allowing Multiple Bots

If you want to allow multiple bots in the same meeting, set `allow_multiple_bots: true` when creating the bot:

```json
{
  "meeting_url": "https://meet.google.com/abc-defg-hij",
  "bot_name": "Bot 1",
  "allow_multiple_bots": true
}
```

With `allow_multiple_bots: true`, no deduplication lock is applied, and multiple bots can join the same meeting.

### Use Cases

**Prevent duplicates (`allow_multiple_bots: false`):**
- Production environments where duplicate bots are unwanted
- Preventing accidental double-booking
- Ensuring only one bot per meeting

**Allow multiple bots (`allow_multiple_bots: true`):**
- Testing scenarios
- Multiple recording perspectives
- Backup bots for reliability

## Rate Limiting

Rate limiting controls how many requests per second your team can make to the API.

### How It Works

- Rate limits are applied **per team** (not per API key)
- Limits are measured in **requests per second**
- **GET requests are not rate limited** (list and get endpoints)
- Only POST, PATCH, and DELETE requests are rate limited

### Default Rate Limits

Default rate limits vary by plan:

- **Pay-as-you-go**: 5 requests/second
- **Pro**: 10 requests/second
- **Scale**: 20 requests/second
- **Enterprise**: 20 requests/second (can be customised)

### Rate Limit Headers

When making requests, the API includes rate limit headers:

- `x-ratelimit-limit`: Maximum requests per second
- `x-ratelimit-remaining`: Remaining requests in the current window
- `x-ratelimit-reset`: Time when the rate limit resets
- `retry-after`: Seconds to wait before retrying (when limit exceeded)

### Rate Limit Errors

When you exceed the rate limit, you'll receive a `429 Too Many Requests` response:

```json
{
  "success": false,
  "error": "Rate Limited",
  "code": "FST_ERR_TOO_MANY_REQUESTS",
  "statusCode": 429,
  "message": "Rate limit exceeded. Maximum <plan_limit> requests per second allowed. Retry after x seconds",
  "retryAfter": 1
}
```

The response includes a `retry-after` header indicating how many seconds to wait before retrying.

### Best Practices

1. **Respect rate limits**: Implement exponential backoff when you receive 429 errors
2. **Use batch operations**: Create multiple bots in a single request instead of multiple individual requests
3. **Cache responses**: Cache GET requests to reduce API calls
4. **Monitor headers**: Check rate limit headers to understand your current usage

## Daily Bot Cap

In addition to rate limiting, each team has a **daily bot creation limit**:

- **Pay-as-you-go**: 75 bots/day
- **Pro**: 300 bots/day
- **Scale**: 1,000 bots/day
- **Enterprise**: 3,000 bots/day

### How It Works

- The daily bot cap is checked **before** creating each bot
- The limit is based on a 24-hour rolling window
- If the limit is reached, subsequent bot creation requests fail with `DAILY_BOT_CAP_REACHED`
- The cap resets based on when bots were created (not a fixed time)

### Error Response

When the daily bot cap is reached:

```json
{
  "success": false,
  "error": "Rate Limited",
  "message": "Daily bot cap has been reached: 75 bots created within the last 24 hours",
  "code": "FST_ERR_DAILY_BOT_CAP_REACHED",
  "statusCode": 429
}
```

## Combining Limits

All limits work together:

1. **Rate limiting**: Controls requests per second
2. **Daily bot cap**: Controls total bots per day
3. **Token availability**: Controls whether you have tokens to create bots
4. **Deduplication**: Prevents duplicate bots (if enabled)

Make sure to account for all these limits when designing your integration.



---

## Error Codes

Complete reference for bot process error codes in Meeting BaaS v2

### Source: ./content/docs/api-v2/error-codes.mdx


When a bot fails, the error information is included in the `bot.failed` webhook event and in the bot details response. This page documents all possible error codes and their meanings.

## Error Code Structure

Error codes are standardized strings that indicate the reason a bot failed. They are included in:

- `bot.failed` webhook events (`error_code` field)
- Bot details response (`error_code` field)
- Bot status history

## Normal End Reasons

These codes indicate the bot ended normally (not a failure):

### `BOT_REMOVED`
**Title:** Bot Removed  
**Description:** Bot was removed from the meeting.

### `NO_ATTENDEES`
**Title:** No Attendees  
**Description:** No attendees joined the meeting.

### `NO_SPEAKER`
**Title:** No Speaker  
**Description:** No speakers detected during recording.

### `ALL_PARTICIPANTS_LEFT`
**Title:** All Participants Left  
**Description:** All human participants left the meeting. The bot leaves `timeout_config.everyone_left_timeout` seconds after the last participant (30 by default).

### `RECORDING_TIMEOUT`
**Title:** Recording Timeout  
**Description:** Recording timeout reached.

### `API_REQUEST`
**Title:** API Request  
**Description:** Recording stopped via API request (using the leave endpoint).

## Error End Reasons

These codes indicate the bot failed due to an error:

### `BOT_NOT_ACCEPTED`
**Title:** Bot Not Accepted  
**Description:** Bot was not accepted into the meeting, either by the participants or the meeting platform.

**Token Charging:** Only recording tokens are charged (based on waiting room duration).

### `TIMEOUT_WAITING_TO_START`
**Title:** Timeout Waiting to Start  
**Description:** Timeout waiting to start recording.

**Token Charging:** Only recording tokens are charged (based on waiting room duration).

### `CANNOT_JOIN_MEETING`
**Title:** Cannot Join Meeting  
**Description:** Cannot join meeting - meeting is not reachable or may not exist.

### `BOT_REMOVED_TOO_EARLY`
**Title:** Bot Removed Too Early  
**Description:** Bot was removed too early; the video is too short.

### `INVALID_MEETING_URL`
**Title:** Invalid Meeting URL  
**Description:** Invalid meeting URL provided.

### `STREAMING_SETUP_FAILED`
**Title:** Streaming Setup Failed  
**Description:** Failed to set up streaming audio.

### `LOGIN_REQUIRED`
**Title:** Login Required  
**Description:** Login required to access the meeting.

### `INTERNAL_ERROR`
**Title:** Internal Error  
**Description:** Internal error occurred during recording.

## Crash Reasons

These codes indicate the bot process crashed:

### `OOM_KILLED`
**Title:** Out of Memory  
**Description:** Bot process was killed due to out of memory.

### `SIGTERM`
**Title:** Process Terminated  
**Description:** Bot process was terminated.

### `FORCE_KILLED`
**Title:** Force Killed  
**Description:** Bot process was force killed.

### `GENERAL_ERROR`
**Title:** General Error  
**Description:** Bot process exited with a general error.

## Pre-Recording Stop

### `EXITING_MEETING_BEFORE_RECORD`
**Title:** Exiting Meeting Before Record
**Description:** The bot left the meeting before recording started. This can happen if the bot was requested to leave via the API (leave endpoint, scheduled bot deletion, or calendar bot cancellation), or if the meeting ended before the bot was accepted.

**Token Charging:** No tokens are consumed for pre-recording stops.

## Transcription Errors

### `TRANSCRIPTION_FAILED`
**Title:** Transcription Failed  
**Description:** The transcription process failed. Please try again using re-transcribe endpoint or contact support.

**Token Charging:** Recording and streaming tokens are charged, but transcription tokens are not.

## Zoom-Specific Errors

These errors are specific to Zoom meetings:

### `WAITING_FOR_HOST_TIMEOUT`
**Title:** Waiting for Host Timeout
**Description:** The bot timed out while waiting for the meeting host to join the meeting.

**Resolution:** Ensure the meeting host joins before the timeout expires. You can increase the timeout via `timeout_config.waiting_room_timeout`.

### `WAITING_FOR_AUTHORIZED_USER_TIMEOUT`
**Title:** Waiting for Authorized User Timeout
**Description:** The bot timed out waiting for the authorized user (associated with the OBF token) to join the meeting. When using OBF tokens, the Zoom user who authorized your app must be present in the meeting for the bot to join successfully. The bot retries joining every few seconds, but if the authorized user never appears, this timeout is triggered.

**Resolution:** Ensure the authorized user joins the meeting before or shortly after the bot. You can increase the timeout via `timeout_config.waiting_room_timeout`.

### `UNABLE_JOIN_EXTERNAL_MEETING`
**Title:** Unable to Join External Meeting
**Description:** The Zoom SDK app is not authorized to join meetings hosted by a different Zoom organization. This occurs when the SDK app's configuration restricts it to meetings within its own Zoom organization.

**Resolution:** Ensure the Zoom SDK app has permission to join external meetings in its [Zoom Marketplace app settings](https://marketplace.zoom.us/). Alternatively, use an OBF token from a user within the meeting's Zoom organization.

### `RECORDING_RIGHTS_NOT_GRANTED`
**Title:** Recording Rights Not Granted  
**Description:** The bot was unable to obtain recording rights from the meeting host.

### `CANNOT_REQUEST_RECORDING_RIGHT`
**Title:** Cannot Request Recording Right  
**Description:** The bot could not request recording rights. The meeting may not have recording enabled.

### `MEETING_ENDED_PREMATURELY`
**Title:** Meeting Ended Prematurely  
**Description:** The meeting ended before the bot could participate.

### `SET_ZOOM_ID_AND_PWD_TOGETHER`
**Title:** Zoom SDK Configuration Error  
**Description:** Zoom SDK ID and password must be set together.

### `CANNOT_GET_JWT_TOKEN`
**Title:** Cannot Get JWT Token  
**Description:** Unable to obtain JWT token with the provided Zoom SDK credentials.

### `SDK_AUTH_FAILED`
**Title:** SDK Authentication Failed  
**Description:** Zoom SDK authentication failed with the provided credentials.

### `ZOOM_ACCESS_TOKEN_ERROR`
**Title:** Zoom Access Token Error
**Description:** An error occurred while obtaining the Zoom access token (ZAK token). This can happen when using `zak_token_url` and the endpoint fails to return a valid token.

### `ZOOM_OBF_TOKEN_ERROR`
**Title:** Zoom OBF Token Error
**Description:** An error occurred while obtaining or using the OBF (On Behalf Of) token. This can happen when:

- The `obf_token` provided is invalid or expired
- The `obf_token_url` endpoint fails to return a valid token
- The stored credential (`credential_id`) has invalid or expired OAuth tokens
- Token refresh fails for managed OAuth credentials

**Resolution:** Check your OBF token configuration. If using stored credentials, verify the credential state is "active" via `GET /v2/zoom-credentials/{id}`. If the credential is invalid, prompt the user to re-authorize.

### `RECORDING_START_TIMEOUT`
**Title:** Recording Start Timeout
**Description:** Recording privilege was granted by the host, but the recording never started within the expected time. This may indicate an issue with the meeting platform's recording system.

**Token Charging:** Recording tokens are charged based on the time spent waiting.

### `HOST_CLIENT_CANNOT_GRANT_PERMISSION`
**Title:** Host Client Cannot Grant Permission
**Description:** The meeting host is using a Zoom client (such as Zoom Rooms) that cannot display the recording permission dialog. The bot cannot record this meeting.

**Resolution:** This is a limitation of certain Zoom clients. The host would need to join from a standard Zoom desktop or mobile client to grant recording permission.

## Google Meet Authentication Errors

These errors apply to [authenticated Google Meet bots](/docs/api-v2/authenticated-bots/meet) that sign in as a Google Workspace user via SAML SSO (`meet_config`).

### `MEET_LOGIN_UNAVAILABLE`
**Title:** Meet Login Unavailable
**Description:** No meet login slot was available to authenticate the bot — every matching login was saturated (at its concurrent-session capacity) or no active login matched the selector — and `meet_config.fallback` was `fail`.

**Resolution:** Add more logins to the pool, reduce concurrency, or set `meet_config.fallback` to `anonymous`. Monitor headroom with `GET /v2/meet-logins/utilization` and the **Meet Login Utilization** alert.

### `MEET_LOGIN_REQUIRED`
**Title:** Meet Login Required
**Description:** The meeting required a signed-in user, but the bot could not authenticate (no `meet_config` was supplied, or the selected login could not be used).

**Resolution:** Send the bot with a valid `meet_config` and ensure the selected login's state is `active` via `GET /v2/meet-logins/{credential_id}`.

### `MEET_LOGIN_FAILED_SAML_REJECTED`
**Title:** Meet Login Failed — SAML Rejected
**Description:** Google rejected the SAML assertion during sign-in. Usually the certificate uploaded to Google Admin Console no longer matches the workspace's certificate, or the Legacy SSO profile is misconfigured or unassigned.

**Resolution:** Verify the certificate in Google Admin matches the workspace `cert_pem` and that the SSO profile points at the `/v2/meet-sso/*` endpoints and is assigned to the bot group/OU that contains the account. The workspace auto-flips to `invalid`; re-enable it via `PATCH /v2/meet-workspaces/{workspace_id}` after fixing the configuration.

### `MEET_LOGIN_FAILED_TIMEOUT`
**Title:** Meet Login Failed — Timeout
**Description:** The SSO sign-in flow did not complete within the expected time.

**Resolution:** Confirm the Workspace user completed its first-time interactive "Welcome to Workspace" login — this must be done in a browser after the account is created and **before** the Legacy SSO profile is assigned to it — and that the account is not suspended, then retry. The login may auto-flip to `invalid`; re-enable it via `PATCH /v2/meet-logins/{credential_id}` after resolving the cause.

## System Errors

These errors occur when the system attempts to create a bot instance. For immediate bots, this happens at creation time and the error is returned in the API response. For scheduled and calendar bots, these errors can appear in `bot.failed` webhook events when the bot is being queued to join the meeting (at its scheduled join time).

### `INSUFFICIENT_TOKENS`
**Title:** Insufficient Tokens  
**Description:** Not enough tokens were available to launch the bot.

**When it occurs:**
- **Immediate bots**: When you call `POST /v2/bots` (error returned in API response)
- **Scheduled bots**: When the bot is being queued at its `join_at` time (error sent via `bot.failed` webhook)
- **Calendar bots**: When the bot is being queued at its scheduled join time (error sent via `bot.failed` webhook)

### `DAILY_BOT_CAP_REACHED`
**Title:** Daily Bot Cap Reached  
**Description:** The daily bot creation limit configured for this team has been reached.

**When it occurs:**
- **Immediate bots**: When you call `POST /v2/bots` (error returned in API response)
- **Scheduled bots**: When the bot is being queued at its `join_at` time (error sent via `bot.failed` webhook)
- **Calendar bots**: When the bot is being queued at its scheduled join time (error sent via `bot.failed` webhook)

**Note:** For scheduled and calendar bots, the daily bot cap is checked when the bot is being queued, not when it's scheduled. This means a bot scheduled for later in the day might fail if the daily cap is reached before its scheduled time.

### `BOT_ALREADY_EXISTS`
**Title:** Bot Already Exists  
**Description:** A bot is already running for this meeting URL.

**When it occurs:**
- **Immediate bots**: When you call `POST /v2/bots` and `allow_multiple_bots` is `false` (error returned in API response)
- **Scheduled bots**: When the bot is being queued and another bot already exists for the same meeting URL (error sent via `bot.failed` webhook)
- **Calendar bots**: When the bot is being queued and another bot already exists for the same meeting URL (error sent via `bot.failed` webhook)

## Unknown Error

### `UNKNOWN_ERROR`
**Title:** Unknown Error  
**Description:** An unknown error occurred. Please contact support.

This is a fallback error code used when the actual error cannot be determined or mapped to a known error code.

## Token Charging

Different error codes result in different token charges:

- **User-responsible errors** (`BOT_NOT_ACCEPTED`, `TIMEOUT_WAITING_TO_START`): Only recording tokens charged (based on waiting room duration)
- **Transcription errors** (`TRANSCRIPTION_FAILED`): Recording and streaming tokens charged, transcription tokens not charged
- **Other errors**: No tokens charged (reserved tokens are released)
- **Normal end reasons**: Full tokens charged based on meeting duration and features used

## Handling Errors

When you receive a `bot.failed` webhook:

1. Check the `error_code` to understand what went wrong
2. Review the `error_message` for additional context
3. For user-responsible errors (`BOT_NOT_ACCEPTED`, `TIMEOUT_WAITING_TO_START`, `WAITING_FOR_AUTHORIZED_USER_TIMEOUT`), ensure meeting settings allow bots and authorized users join promptly
4. For transcription errors, you can retry transcription using the re-transcribe endpoint
5. For system errors, check your token balance and daily bot cap
6. For unknown errors, contact support with the bot ID and error details



---

## Calendar integration

Learn how to integrate calendars and schedule bots automatically

### Source: ./content/docs/api-v2/getting-started/calendars.mdx


Meeting BaaS v2 allows you to connect calendars (Google Calendar, Microsoft Outlook) and automatically schedule bots for calendar events. This guide walks you through setting up calendar integration in your application.

## Overview

Calendar integration enables:

- Automatic bot scheduling for calendar events
- Real-time sync of calendar events via push subscriptions
- Webhook notifications for calendar changes
- Support for recurring events
- Automatic handling of event reschedules and cancellations

## Prerequisites

Before you can integrate calendars, you need to set up OAuth applications with Google and/or Microsoft. Meeting BaaS v2 uses a **bring-your-own-credentials** model, meaning you create and manage your own OAuth applications and provide the credentials when creating calendar connections.

### What You Need

You'll need two sets of credentials:

1. **Your Application's OAuth Credentials** (Service Level):
   - Google: OAuth 2.0 Client ID and Client Secret
   - Microsoft: Azure AD Application (Client) ID and Client Secret

2. **User's OAuth Refresh Token** (User Level):
   - OAuth refresh token obtained when each user authorizes your application to access their calendar

<Callout type="info">
  **Best Practice**: Request calendar access as a separate step after initial user signup. Users are more likely to grant calendar access when it's clearly tied to a specific feature they want to use.
</Callout>

## Create Google Calendar OAuth Application

You'll need to create a Google OAuth application that users can authorize to access their calendar. You can skip this step if your application won't support Google Calendar. We recommend creating separate applications for development and production.

### Steps

1. **Create a Google Cloud Project**: Follow the directions [here](https://support.google.com/cloud/answer/15549257) to create a new Google Cloud project that uses OAuth.

2. **Enable Google Calendar API**: In your Google Cloud project, go to "APIs & Services" > "Library" and enable the [Google Calendar API](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com).

3. **Create OAuth 2.0 Credentials**: 
   - Go to "APIs & Services" > "Credentials"
   - Click "Create Credentials" > "OAuth client ID"
   - Choose "Web application" as the application type
   - Add your authorized redirect URIs
   - Use these scopes when requesting authorization:
     - `https://www.googleapis.com/auth/calendar.readonly` - To read calendar and event data
     - `https://www.googleapis.com/auth/userinfo.email` - To get the user's email address (optional but recommended)

4. **OAuth Consent Screen**: 
   - Configure your OAuth consent screen in "APIs & Services" > "OAuth consent screen"
   - Google will need to approve your application before external users can authorize it. See [here](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) for more information
   - Until your app is approved, only users on your test users list can authorize it. To edit the test users list, go to "OAuth Consent Screen" > "Test Users"

### Important Notes for Google OAuth

- **Refresh Token Requirement**: Calendar connections require offline access. When implementing the OAuth flow, you **must** include:
  - `access_type=offline` parameter
  - `prompt=consent` parameter (to force the consent screen and ensure you get a refresh token)
- Without a refresh token, the connection will expire after ~1 hour and cannot be renewed

## Create Microsoft Calendar OAuth Application

You'll need to create a Microsoft Azure AD application that users can authorize to access their calendar. You can skip this step if your application won't support Microsoft Calendar. We recommend creating separate applications for development and production.

### Steps

1. **Register an Azure AD Application**: Follow the directions [here](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app) to create a new Microsoft Azure Active Directory application. When it asks you to choose "Supported account types", select "Accounts in any organizational directory (Any Microsoft Entra ID tenant - Multitenant) and personal Microsoft accounts (e.g. Skype, Xbox)".

2. **Configure API Permissions**: 
   - Go to "API permissions" in your Azure AD app
   - Add these delegated permissions:
     - `Calendars.Read` - To read calendar and event data
     - `User.Read` - To get the user's profile information (optional but recommended)
   - Click "Add a permission" > "Microsoft Graph" > "Delegated permissions"

3. **Publisher Verification** (Optional but Recommended):
   - Microsoft can verify your application before external users can authorize it. See [here](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview) for more information
   - This process is automated and should take less than an hour
   - Steps to get verified:
     - [Join the Microsoft AI Cloud Partner Program](https://partner.microsoft.com/en-us/partnership)
     - [Configure your app's publisher domain](https://learn.microsoft.com/en-us/entra/identity-platform/howto-configure-publisher-domain)
     - [Mark your app as publisher verified](https://learn.microsoft.com/en-us/entra/identity-platform/mark-app-as-publisher-verified)

### Important Notes for Microsoft OAuth

- **Refresh Token Requirement**: Calendar connections require offline access. When implementing the OAuth flow, you **must** include:
  - `offline_access` scope in your OAuth request
- Without a refresh token, the connection will expire after ~1 hour and cannot be renewed
- **Tenant ID**: For Microsoft, you'll need to provide the Azure AD tenant ID. You can find this in Azure Portal > Azure Active Directory > Overview. You can also use `common`, `organizations`, or `consumers` for multi-tenant scenarios

## Implement OAuth Flow

You'll need to add code to handle the OAuth flow for users to authorize your Calendar OAuth applications. The flow is essentially the same for both Google and Microsoft:

1. **Add an authorization endpoint**: Redirect users to the OAuth provider's authorization URL
2. **Add a callback endpoint**: Handle the OAuth callback and exchange the authorization code for tokens
3. **Exchange authorization code for refresh token**: In your callback endpoint, exchange the authorization code for an access token and refresh token
4. **Create calendar connection**: After obtaining the refresh token, make a `POST /v2/calendars` request to create the calendar connection, passing:
   - `oauth_client_id`: Your OAuth client ID
   - `oauth_client_secret`: Your OAuth client secret
   - `oauth_refresh_token`: The refresh token obtained from the user's authorization
   - `oauth_tenant_id`: (Microsoft only) The Azure AD tenant ID
   - `raw_calendar_id`: The calendar ID to connect (use `POST /v2/calendars/list-raw` to get available calendars)

## Supported Platforms

- **Google Calendar**: Full support for Google Workspace and personal accounts
- **Microsoft Outlook**: Full support for Microsoft 365 and personal accounts

## Calendar Events

Once connected, calendar events are automatically synced. You can:

- List all calendars
- List events for a calendar
- Get event details
- Schedule bots for specific events or entire event series

## Scheduling Bots for Calendar Events

To schedule a bot for a calendar event:

```bash
curl -X POST "https://api.meetingbaas.com/v2/calendars/CALENDAR-ID/bots" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "event_id": "EVENT-ID",
           "all_occurrences": false,
           "bot_name": "AI Notetaker",
           "recording_mode": "speaker_view"
         }'
```

**Options:**
- `event_id`: The specific event instance ID
- `all_occurrences`: Set to `true` to schedule for all occurrences of a recurring event
- `series_id`: Use this instead of `event_id` to schedule for an entire series

## Shared Service Account Use Case (Invite-To-Schedule)

Once the OAuth flow is configured, and if you want to avoid creating calendar connections for every end-user, you can connect a single dedicated "bot mailbox" (for example, `recording@xyz.io`) and reuse it.

<Callout type="info">
  Meeting BaaS v2 uses a bring-your-own-credentials model and requires OAuth refresh tokens obtained via a normal OAuth consent flow. See [Implement OAuth Flow](#implement-oauth-flow) above. The practical workaround for a "service account" is to use a dedicated mailbox/user account that can complete OAuth once, then reuse its refresh token.
</Callout>

### How it works

1. Create a dedicated provider account and calendar (the bot mailbox).
2. Run a single OAuth consent flow for the bot mailbox to obtain its refresh token, then connect that calendar to Meeting BaaS v2 using `POST /v2/calendars` (you'll get one `calendar_id` for this shared connection).
3. When you need a bot, create the meeting/event and invite the bot mailbox. Make sure the event contains a meeting URL (since bot scheduling depends on it).
4. Meeting BaaS syncs the event into that connection and emits webhooks for the connection and subsequent event changes.
5. In your webhook handler, schedule the bot for the relevant `event_id` using `POST /v2/calendars/{calendar_id}/bots`. For recurring meetings, prefer `series_id` or `all_occurrences`.

## Webhooks

Calendar integrations trigger webhook events for:
- **Connection changes**: When a calendar connection is created, updated, or has a status change
- **Initial sync**: A `calendar.events_synced` webhook is sent once when a calendar is first connected, containing all events within the 30-day window
- **Event changes**: Individual webhooks for event creation, updates, and cancellations (sent for all subsequent changes after initial sync)

### Initial Sync Webhook

When a calendar connection is first created, you'll receive a single `calendar.events_synced` webhook containing all events within the 30-day materialization window. This webhook is sent **only once** and will not be triggered again for:
- Subsequent syncs via push notifications
- Manual resyncs
- Periodic background syncs

**How to use it:**

You have two options for handling the initial event data:

1. **Use the webhook payload**: The `calendar.events_synced` webhook contains the complete event data, which you can use for initial reconciliation
2. **Call the API endpoints**: Alternatively, you can call the `GET /v2/calendars/{calendar_id}/events` or `GET /v2/calendars/{calendar_id}/series` endpoints to fetch the initial event data

Most applications use the API endpoints for initial reconciliation, as they may already be calling these endpoints for other purposes.

See the [Webhooks documentation](/docs/api-v2/webhooks) for details on all calendar webhook events and their payloads.

## FAQ

<Accordions type="single">

<Accordion
  title="What happens if a calendar event is updated close to its start time?"
>

**Lock Window Behavior (4 minutes before event start):**

When an event is updated within 4 minutes of its start time, the system enters a "lock window" where the original bot schedule is preserved to prevent disruption. Here's what happens:

- **Original bot continues**: The bot that was already scheduled will still attempt to join using the original meeting details
- **New bot is also created**: A second bot schedule is created with the updated event details
- **Why this happens**: The original bot may have already been queued for processing before the event update occurred

**Outside Lock Window (more than 4 minutes before start):**

If an event is updated more than 4 minutes before its start time, the bot schedule is safely updated with the new event details, and only one bot will join.

</Accordion>

<Accordion
  title="What happens if a calendar event is deleted close to its start time?"
>

When a calendar event is deleted, the bot schedule is automatically cancelled. If a bot has already been spawned for the event, it will be stopped — the bot will abort before joining or leave the meeting if it's already in.

No tokens are consumed if the bot hadn't started recording yet.

</Accordion>

<Accordion
  title="What happens if the meeting URL is removed from an event?"
>

**If the event originally had a meeting URL:**
- The bot will use the meeting URL from the bot configuration, which was captured when the bot was scheduled
- The bot will still attempt to join even if the URL is later removed from the calendar event

**If the event never had a meeting URL:**
- No bot schedule is created
- Calendar events without meeting URLs are skipped during bot scheduling

</Accordion>

<Accordion title="How often are calendar events synced?">

Calendar events are synced via **push notifications (real-time)**:
- **Google Calendar**: Push notifications via watch channels (renewed every 7 days)
- **Microsoft Calendar**: Push notifications via subscriptions (renewed every 2 days)
- Changes are typically reflected within seconds

</Accordion>

<Accordion
  title="What is the event materialization window?"
>

Meeting BaaS maintains a **30-day rolling window** of calendar events:
- Events are synced from **now** to **30 days in the future**
- Events outside this window are not stored or monitored
- As time progresses, new events enter the window and old events are removed

</Accordion>

<Accordion title="How are recurring events handled?">

**Series-Level Bot Scheduling:**
- You can schedule a bot for all occurrences of a recurring event using `all_occurrences: true` or by providing the `series_id`
- When scheduled at the series level, bots are automatically created for:
  - All existing instances within the 30-day window
  - New instances as they enter the window

**Series Invalidation:**

In some cases, the calendar platform may invalidate an event series (such as when the recurrence pattern changes, an event is moved to a significantly different date, etc.). When this happens:
- All instances of the old series are cancelled
- A new series is created with the updated details
- If series-level bot scheduling was enabled, bots are automatically scheduled for the new series

This behavior is inline with how calendar platforms handle major changes to recurring events.

</Accordion>

<Accordion title="What happens if I decline a calendar event?">

If you decline a calendar event (as the calendar owner):
- The event is treated as **cancelled** in Meeting BaaS
- No bot will be scheduled for declined events
- Existing bot schedules for declined events are automatically cancelled

</Accordion>

<Accordion title="Can I schedule bots for all-day events?">

All-day events are synced and stored, but:
- They typically don't have meeting URLs
- Bots are only scheduled for events with valid meeting URLs
- All-day events without meeting URLs are skipped during bot scheduling

</Accordion>

<Accordion
  title="What meeting platforms are supported?"
>

Meeting BaaS automatically detects meeting URLs for:
- **Zoom** (`zoom.us`)
- **Google Meet** (`meet.google.com`)
- **Microsoft Teams** (`teams.microsoft.com`)
- **Other platforms**: URLs are stored but may not be automatically detected

The meeting platform is detected from:
- The event's meeting URL field
- The event description (for embedded links)
- Conference data (Google Calendar)

</Accordion>

<Accordion
  title="How are event exceptions handled?"
>

**Event exceptions** are recurring event instances that have been modified:
- Modified start time
- Changed title, description, or location
- Different meeting URL

Exceptions are:
- Tracked with an `is_exception: true` flag
- Synced and stored separately from the series pattern
- Handled correctly for bot scheduling

</Accordion>

<Accordion title="What if my OAuth credentials expire?">

**Refresh Token Expiration:**
- Google: Refresh tokens don't expire unless revoked by the user
- Microsoft: Refresh tokens are valid for 90 days but are automatically renewed with each use

**If credentials become invalid:**
- The calendar connection status changes to `error` or `revoked`
- You'll receive a webhook notification
- Users must re-authorize your application to restore the connection

</Accordion>

<Accordion
  title="How do I handle calendar connection errors?"
>

Monitor the `status` field on calendar connections:
- `active`: Connection is working normally
- `error`: Temporary error (e.g., sync failure) - may recover automatically
- `revoked`: User revoked access - requires re-authorization
- `permission_denied`: Missing required permissions - check OAuth scopes

You'll receive webhook notifications for connection status changes.

</Accordion>

<Accordion
  title="Can I connect multiple calendars from the same account?"
>

Yes! You can create separate calendar connections for:
- Multiple calendars from the same Google account
- Multiple calendars from the same Microsoft account
- Primary calendar + shared calendars

Each connection is independent and has its own:
- Sync status
- Bot schedules
- Webhook events

</Accordion>
</Accordions>



---

## Getting the data

Learn how to retrieve meeting recordings, transcriptions, and other data from bots

### Source: ./content/docs/api-v2/getting-started/getting-the-data.mdx


Once a bot completes recording a meeting, you can retrieve the meeting data including recordings, transcriptions, and metadata.

## Getting Bot Details

To get all information about a bot, including artifact URLs:

```bash
curl -X GET "https://api.meetingbaas.com/v2/bots/BOT-ID" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Response:**

```json
{
  "success": true,
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "status": "completed",
    "meeting_url": "https://meet.google.com/...",
    "video": "https://s3.amazonaws.com/.../video.mp4",
    "audio": "https://s3.amazonaws.com/.../audio.mp3",
    "transcription": "https://s3.amazonaws.com/.../transcription.json",
    "diarization": "https://s3.amazonaws.com/.../diarization.json",
    "participants": [
      { "name": "Alice", "id": 1, "display_name": "Alice", "profile_picture": "https://..." },
      { "name": "Bob", "id": 2 }
    ],
    "speakers": [
      { "name": "Alice", "id": 1, "display_name": "Alice", "profile_picture": "https://..." },
      { "name": "Bob", "id": 2 }
    ],
    "duration_seconds": 3600,
    "created_at": "2025-01-15T10:00:00Z",
    "updated_at": "2025-01-15T11:00:00Z"
  }
}
```

## Getting Bot Status

For a lightweight status check:

```bash
curl -X GET "https://api.meetingbaas.com/v2/bots/BOT-ID/status" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Response:**

```json
{
  "success": true,
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "status": "in_call_recording",
    "transcription_status": "processing",
    "updated_at": "2025-01-15T10:30:00Z"
  }
}
```

## Getting Screenshots

To get screenshots taken during the meeting:

```bash
curl -X GET "https://api.meetingbaas.com/v2/bots/BOT-ID/screenshots" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Note:** Screenshots are only available for Google Meet and Microsoft Teams. Zoom does not support screenshots.

## Artifact URLs

All artifact URLs (video, audio, transcription, diarization) are **presigned S3 URLs** that are valid for **4 hours**. Make sure to download them within this time window.

For detailed information about each artifact type, their formats, and use cases, see the [Artifacts documentation](/docs/api-v2/artifacts).

## Recommended Approach

Instead of polling the API, we recommend:

1. **Use webhooks**: Configure webhooks in your account settings to receive `bot.completed` events automatically
2. **Use callbacks**: Provide a `callback_config` when creating the bot to receive notifications for that specific bot
3. **Poll only when necessary**: If you must poll, use a judicious interval (e.g., every 5-10 minutes) and only for reconciliation purposes

For more details, see the [Webhooks documentation](/docs/api-v2/webhooks).


---

## Removing a bot

Learn how to remove or delete bots from meetings

### Source: ./content/docs/api-v2/getting-started/removing-a-bot.mdx


You can remove a bot from a meeting or delete bot data using the v2 API. There are two operations:

1. **Leave meeting**: Instruct a bot to leave the meeting immediately (while it's active)
2. **Delete data**: Permanently delete a bot and all its data (after it's completed or failed)

## Leave Meeting

To instruct a bot to leave the meeting immediately:

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots/BOT-ID/leave" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "message": "Bot leave request sent successfully."
  }
}
```

### When Can You Leave a Bot?

The leave endpoint works for bots in any active (non-terminal) state:

- `queued`: Bot hasn't started joining yet
- `pickup_delayed`: Bot has stayed in the `queued` status longer than the expected pickup window
- `joining_call`: Bot is attempting to join the meeting
- `in_waiting_room`: Bot is waiting in the meeting's waiting room
- `in_call_not_recording`: Bot is in the meeting but not recording
- `in_call_recording`: Bot is actively recording
- `recording_paused`: Bot recording is paused
- `recording_resumed`: Bot recording has resumed

It also works for **scheduled bots** that haven't spawned yet — the scheduled bot will be cancelled atomically.

### Error Responses

**404 Not Found:**
```json
{
  "success": false,
  "error": "Not Found",
  "message": "Bot with ID 'BOT-ID' not found",
  "code": "FST_ERR_BOT_NOT_FOUND_BY_ID",
  "statusCode": 404
}
```

**409 Conflict (Bot status doesn't allow leaving):**
```json
{
  "success": false,
  "error": "Conflict",
  "message": "Status of bot 'BOT-ID' is: completed. Operation not permitted in this state.",
  "code": "FST_ERR_BOT_STATUS",
  "statusCode": 409
}
```

This error occurs when the bot is in a terminal status:
- `completed`: Bot has already completed
- `failed`: Bot has already failed

### How It Works

When you call the leave endpoint:
1. The stop signal is delivered to the bot process asynchronously with retries
2. If the bot hasn't started yet (e.g., still `queued`), it will check for pending stop requests on startup and abort before joining the meeting
3. **Pre-recording stops** (bot was in `queued`, `joining_call`, `in_waiting_room`, or `in_call_not_recording`): The bot exits with an `EXITING_MEETING_BEFORE_RECORD` error code. No tokens are consumed.
4. **Recording stops** (bot was in `in_call_recording`, `recording_paused`, or `recording_resumed`): The bot stops recording and transitions to `completed` status. Tokens are consumed based on recording duration.
5. A final webhook event will be sent when the bot finishes processing.

## Delete Bot Data

To permanently delete a bot and all its associated data (recordings, transcriptions, etc.):

```bash
curl -X DELETE "https://api.meetingbaas.com/v2/bots/BOT-ID/delete-data" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

**Response:**
```json
{
  "success": true,
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "deleted": true
  }
}
```

### When Can You Delete Bot Data?

The delete endpoint can only be called when the bot is in one of these statuses:

- `completed`: Bot has successfully completed recording and processing
- `failed`: Bot has failed

### Error Responses

**404 Not Found:**
```json
{
  "success": false,
  "error": "Not Found",
  "message": "Bot with ID 'BOT-ID' not found",
  "code": "FST_ERR_BOT_NOT_FOUND_BY_ID",
  "statusCode": 404
}
```

**409 Conflict (Bot status doesn't allow deletion):**
```json
{
  "success": false,
  "error": "Conflict",
  "message": "Status of bot 'BOT-ID' is: in_call_recording. Operation not permitted in this state.",
  "code": "FST_ERR_BOT_STATUS",
  "statusCode": 409
}
```

This error occurs when the bot is still active (e.g., `in_call_recording`, `transcribing`, etc.). You must wait for the bot to complete or fail, or use the leave endpoint first.

**Note:** This permanently deletes the bot and all its data. This action cannot be undone.

## Cancel Scheduled Bot

To cancel a scheduled bot:

```bash
curl -X DELETE "https://api.meetingbaas.com/v2/bots/scheduled/SCHEDULED-BOT-ID" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY"
```

This can be called at any time before the bot reaches a terminal state (`cancelled`, `completed`, or `failed`). If the bot hasn't been spawned yet, the scheduled bot record is cancelled atomically. If the scheduling cron has already spawned the bot, the stop request is persisted and delivered to the bot process. If the bot hadn't started recording, it will exit with `EXITING_MEETING_BEFORE_RECORD` and no tokens are consumed. If recording was already in progress, the bot stops recording normally and tokens are consumed up to the stop time.

**Note:** You can also use the leave endpoint (`POST /v2/bots/:bot_id/leave`) with the scheduled bot's UUID to achieve the same result.

## Important Notes

- Deleting a bot's data removes all associated data including recordings, transcriptions, and screenshots
- Deleted data cannot be recovered
- If a bot is currently recording, leaving it will stop the recording. Use the delete data endpoint afterward to remove artifacts.
- Scheduled and calendar bots can be cancelled at any time — if a bot has already been spawned, it will be stopped automatically



---

## Sending a bot

Learn how to send bots to meetings using the Meeting BaaS v2 API

### Source: ./content/docs/api-v2/getting-started/sending-a-bot.mdx


You can send a bot to a meeting in two ways:

1. **Immediate**: The bot joins the meeting right away
2. **Scheduled**: The bot joins at a specific time in the future

## Immediate Bot

Send a POST request to `https://api.meetingbaas.com/v2/bots`:

<Tabs items={['Bash', 'Python', 'JavaScript']}>
  <Tab value="Bash">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/bots" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "meeting_url": "https://meet.google.com/abc-defg-hij",
               "bot_name": "AI Notetaker",
               "recording_mode": "speaker_view",
               "transcription_enabled": true,
               "transcription_config": {
                 "provider": "gladia"
               }
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    url = "https://api.meetingbaas.com/v2/bots"
    headers = {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
    }
    data = {
        "meeting_url": "https://meet.google.com/abc-defg-hij",
        "bot_name": "AI Notetaker",
        "recording_mode": "speaker_view",
        "transcription_enabled": true,
        "transcription_config": {
            "provider": "gladia"
        }
    }
    response = requests.post(url, json=data, headers=headers)
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    fetch("https://api.meetingbaas.com/v2/bots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        meeting_url: "https://meet.google.com/abc-defg-hij",
        bot_name: "AI Notetaker",
        recording_mode: "speaker_view",
        transcription_enabled: true,
        transcription_config: {
          provider: "gladia"
        }
      }),
    })
      .then((response) => response.json())
      .then((data) => console.log(data.data.bot_id))
      .catch((error) => console.error("Error:", error));
    ```
  </Tab>
</Tabs>

## Scheduled Bot

To schedule a bot to join at a specific time, use `POST /v2/bots/scheduled`:

<Tabs items={['Bash', 'Python', 'JavaScript']}>
  <Tab value="Bash">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/bots/scheduled" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "meeting_url": "https://meet.google.com/abc-defg-hij",
               "bot_name": "AI Notetaker",
               "recording_mode": "speaker_view",
               "join_at": "2025-01-20T14:00:00Z"
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests
    from datetime import datetime

    url = "https://api.meetingbaas.com/v2/bots/scheduled"
    headers = {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
    }
    data = {
        "meeting_url": "https://meet.google.com/abc-defg-hij",
        "bot_name": "AI Notetaker",
        "recording_mode": "speaker_view",
        "join_at": "2025-01-20T14:00:00Z"  # ISO 8601 format
    }
    response = requests.post(url, json=data, headers=headers)
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    fetch("https://api.meetingbaas.com/v2/bots/scheduled", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        meeting_url: "https://meet.google.com/abc-defg-hij",
        bot_name: "AI Notetaker",
        recording_mode: "speaker_view",
        join_at: "2025-01-20T14:00:00Z"  // ISO 8601 format
      }),
    })
      .then((response) => response.json())
      .then((data) => console.log(data.data.bot_id))
      .catch((error) => console.error("Error:", error));
    ```
  </Tab>
</Tabs>

## Request Parameters

### Required Parameters

- `meeting_url`: The meeting URL (Google Meet, Microsoft Teams, or Zoom)
- `bot_name`: The display name of the bot

### Recording Options

- `recording_mode`: One of:
  - `"speaker_view"` (default): Shows only the active speaker
  - `"gallery_view"`: Shows all participants
  - `"audio_only"`: Audio recording only (MP3)

### Bot Appearance

- `bot_image`: Optional. URL to the bot's avatar image (JPEG or PNG, HTTPS required)

### Transcription

- `transcription_enabled`: Set to `true` to enable transcription
- `transcription_config`: Required if `transcription_enabled` is `true`:
  - `provider`: `"gladia"` (default), `"deepgram"`, `"assemblyai"`, `"speechmatics"`, or `"soniox"` (plus `"elevenlabs"` for real-time streaming)
  - `api_key`: Optional. Your transcription provider API key (for BYOK transcription)
  - `custom_params`: Optional. Custom parameters for the transcription provider

### Callbacks

- `callback_enabled`: Set to `true` to enable callbacks for this bot
- `callback_config`: Required if `callback_enabled` is `true`:
  - `url`: The URL to receive callback notifications
  - `method`: `"POST"` (default) or `"PUT"`
  - `secret`: Optional. Secret key included in `x-mb-secret` header for verification

### Timeouts

- `timeout_config`: Optional object:
  - `waiting_room_timeout`: Seconds to wait in waiting room (default: 600, min: 120, max: 1800)
  - `no_one_joined_timeout`: Seconds to wait if no one joins (default: 600, min: 120, max: 1800)
  - `silence_timeout`: Once a participant has been identified, no_one_joined_timeout stops and silence_timeout kicks in. When there is continued silence for the seconds provided, the bot leaves the meeting (default: 600, min: 300, max: 3600)
  - `everyone_left_timeout`: Seconds the bot stays once every other participant has left, then it leaves with `ALL_PARTICIPANTS_LEFT` (default: 30, min: 10, max: 1800). Participants listed in `ignored_participant_names` are not counted. The bot starts checking for an empty meeting 5 minutes into the recording.
  - `bot_detection`: Optional object. Makes the bot leave sooner when every participant still in the call is a bot (for example other notetakers). Omit it or send `null` to keep it off; send `{}` to turn it on with the defaults. Fields:
    - `activate_after`: Seconds into the recording before the bot may leave because only bots remain (default: 300, min: 60, max: 3600)
    - `timeout`: Seconds that only bots must remain before the bot leaves with `ALL_PARTICIPANTS_LEFT`. A human coming back resets it (default: 30, min: 10, max: 1800)
    - `detect_same_account_bots`: `true` to also treat your team's other bots sent to the same meeting as bots, so they don't keep each other in the call (default: `false`)
    - `participant_names.matches`: Names to treat as bots, e.g. `["notetaker", "note taker", "fireflies", "gong"]` (max 50)
    - `participant_names.match_mode`: `"word"` (the default and only value). Case-insensitive; every word of the entry must appear in the name as whole words, in order. `gong` matches `Gong Recorder` but not `Gongora Smith`; `fireflies` matches `Fireflies.ai Notetaker`; `note taker` matches `Acme Note-Taker`; `notetaker` does not match `Note Taker` or `Notetakers`

<Callout type="info">
Zoom bots that join with Zoom credentials (`zoom_config`) use `waiting_room_timeout`, `no_one_joined_timeout` (only when nobody else ever joins) and `everyone_left_timeout`, but not `silence_timeout`. Zoom bots that join without credentials cannot see who is in the meeting, so they ignore `everyone_left_timeout` and leave an empty meeting through `silence_timeout`.
</Callout>

Example `timeout_config` with bot detection:

```json
{
  "timeout_config": {
    "bot_detection": {
      "activate_after": 120,
      "timeout": 30,
      "detect_same_account_bots": true,
      "participant_names": {
        "matches": ["notetaker", "note taker", "fireflies", "gong"],
        "match_mode": "word"
      }
    }
  }
}
```

<Callout type="info">
`bot_detection` only acts after a human has been seen in the meeting, so a bot never leaves a call it joined before the humans. On Google Meet and Microsoft Teams the call must also stay silent for the whole `timeout`. It works on Google Meet, Microsoft Teams and Zoom bots that join with Zoom credentials (`zoom_config`); Zoom bots without credentials don't support it.
</Callout>

### Advanced Options

- `allow_multiple_bots`: `true` (default) to allow multiple bots in the same meeting, `false` to prevent duplicates
- `ignored_participant_names`: **Deprecated**, use `timeout_config.bot_detection.participant_names` instead (still works, not removed yet). Optional list of exact participant names to ignore when evaluating auto-leave conditions. Useful when multiple bots may join the same meeting (e.g., sandbox and staging bots) - each bot can then correctly detect when human participants have left instead of staying because it sees the other bot
- `entry_message`: Optional message the bot sends when joining
- `extra`: Optional custom metadata (included in webhooks and callbacks)
- `streaming_enabled`: Enable audio streaming
- `streaming_config`: Required if `streaming_enabled` is `true`

### Scheduled Bot Specific

- `join_at`: Required for scheduled bots. ISO 8601 timestamp when the bot should join

## Response

The API returns the bot ID:

```json
{
  "success": true,
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000"
  }
}
```

For scheduled bots, the `bot_id` is returned immediately and will be reused when the bot actually joins the meeting.

## Next Steps

- [Get meeting data](/docs/api-v2/getting-started/getting-the-data)
- [Set up webhooks](/docs/api-v2/webhooks) for real-time notifications
- [Remove a bot](/docs/api-v2/getting-started/removing-a-bot)



---

## Setting up webhooks

Learn how to configure webhooks to receive real-time notifications

### Source: ./content/docs/api-v2/getting-started/webhooks.mdx


Webhooks allow you to receive real-time notifications about bot and calendar events without polling the API.

## Overview

Meeting BaaS v2 uses [SVIX](https://www.svix.com/) for reliable webhook delivery. Webhooks are configured at the account level and will receive notifications for all events.

## Configuring Webhooks

Webhooks are configured through your account settings (not via the API). Once configured, you'll receive webhook events for:

- Bot status changes
- Bot completion
- Bot failures
- Calendar events (connections, syncs, event changes)

## Webhook Events

### Bot Events

- `bot.status_change`: Triggered when a bot's status changes
- `bot.completed`: Triggered when a bot successfully completes
- `bot.failed`: Triggered when a bot fails

### Calendar Events

- `calendar.connection_created`: New calendar connection created
- `calendar.connection_updated`: Calendar connection updated
- `calendar.connection_deleted`: Calendar connection deleted
- `calendar.connection_error`: Calendar connection error
- `calendar.events_synced`: Calendar events synced - When a calendar syncs for the first time
- `calendar.event_created`: New calendar event created
- `calendar.event_updated`: Calendar event updated
- `calendar.event_cancelled`: Calendar event cancelled

For detailed information about each event type, see the [Webhooks documentation](/docs/api-v2/webhooks).

## Webhook Security

All webhooks are signed using SVIX's signature verification. Verify webhooks using:

- `svix-id`: Unique message ID
- `svix-timestamp`: Timestamp of the message
- `svix-signature`: Signature for verification

Use SVIX's verification libraries to verify webhook signatures in your code.

## Callbacks

In addition to account-level webhooks, you can also configure **callbacks** per-bot when creating a bot. Callbacks are direct HTTP requests sent to a URL you specify, and are only sent for `bot.completed` and `bot.failed` events.

See the [Webhooks documentation](/docs/api-v2/webhooks) for more details on callbacks.



---

## Introduction

Get started with the Meeting BaaS API v2

### Source: ./content/docs/api-v2/index.mdx


<Callout type="info">
  Meeting BaaS API v2 is the latest version of our API, featuring improved architecture, better error handling, and enhanced features. 
  Both v1 and v2 APIs are currently available and will run in parallel. For v1 documentation, see [API v1](/docs/api).
</Callout>

**Meeting BaaS** 🐟 provides _Meetings Bots As A Service_, with integrated transcription.

This allows you to:

1. **interact with**
2. **transcribe**
3. **AI summarize**

video-meetings through a single unified API. Using Meeting BaaS, you can deploy bots on Microsoft Teams, Google Meet, and Zoom in less than 1 minute.

Our meeting bots act as regular meeting participants with full audio and visual capabilities.

They can listen, speak, use chat, and appear with customizable names and profile pictures.

Just provide a meeting URL through a simple command, and meeting bots will connect to the meeting, give their name and ask to be let in.

Once inside, they record the meeting until it ends, and provide you with the data as they go.

## What's New in v2?

- **Enhanced Error Handling**: More detailed error messages and standardized error responses
- **Better Token Management**: Improved token reservation and consumption tracking
- **Batch Operations**: Create multiple bots in a single request with partial success support
- **Advanced Filtering**: More powerful query parameters for listing bots and events
- **Comprehensive Webhooks**: Detailed webhook events for bot and calendar operations
- **Calendar Integration**: Enhanced calendar sync and bot scheduling features
- **Rate Limiting**: Liberal rate limits per team
- **Deduplication**: Built-in protection against duplicate bot creation

## Getting Started

Ready to start? Check out our getting started guides to learn how to:

- [Send your first bot to a meeting](/docs/api-v2/getting-started/sending-a-bot)
- [Retrieve meeting data](/docs/api-v2/getting-started/getting-the-data)
- [Set up webhooks](/docs/api-v2/getting-started/webhooks)
- [Integrate calendars](/docs/api-v2/getting-started/calendars)

## API Reference

Browse the complete [API Reference](/docs/api-v2/reference) for detailed documentation on all endpoints, request/response schemas, and error codes.



---

## Migration Guide

Complete guide to migrating from Meeting BaaS API v1 to v2

### Source: ./content/docs/api-v2/migration-guide.mdx


This guide helps you migrate your integration from Meeting BaaS API v1 to v2. Both APIs will run in parallel, but v2 offers improved architecture, better error handling, and enhanced features.

<Callout type="warn">
  **Important**: Meeting BaaS v2 does **not** support automatic data migration. Bot data, calendar connections, and scheduled bots from v1 will not be automatically migrated to v2. You'll need to recreate calendar connections and any scheduled bots in v2.
</Callout>

## Overview of Changes

### Key Architectural Changes

- **API Versioning**: v2 uses `/v2/*` prefix for all endpoints
- **Response Format**: Standardized `{success, data, error}` structure
- **Error Handling**: Consistent error codes with `FST_ERR_` prefix

### What's New in v2

- **Batch Operations**: Create multiple bots in a single request
- **Scheduled Bots**: Separate endpoints for scheduled bots with update/delete support
- **Enhanced Webhooks**: More detailed webhook events and callbacks
- **Better Error Codes**: Standardized error codes for programmatic handling
- **Rate Limiting**: Per-team rate limits with clear error messages
- **Deduplication**: Built-in protection against duplicate bot creation
- **Calendar Integration**: Improved calendar sync and bot scheduling

## Authentication Changes

### v1 Authentication

v1 public API routes used API key authentication:

- **Header**: `x-meeting-baas-api-key` or `x-spoke-api-key` (legacy)
- **Required**: All public `/bots/*` and `/calendars/*` endpoints required this header

### v2 Authentication

v2 uses the same API key authentication:

- **Header**: `x-meeting-baas-api-key`
- **Required**: All `/v2/*` endpoints require this header
- **Legacy Header**: `x-spoke-api-key` is no longer supported

**Migration Step**: 
- Ensure you're using `x-meeting-baas-api-key` header (not the legacy `x-spoke-api-key`)
- No other authentication changes needed - API key authentication works the same way

## Endpoint Mapping

### Bot Endpoints

| v1 Endpoint | v2 Endpoint | Changes |
|------------|-------------|---------|
| `POST /bots` | `POST /v2/bots` | Response format changed |
| `GET /bots/bots_with_metadata` | `GET /v2/bots` | New filtering options |
| `GET /bots/meeting_data` | `GET /v2/bots/:bot_id` | Different response structure |
| `DELETE /bots/:uuid` | `POST /v2/bots/:bot_id/leave` | Method changed, new status requirements |
| `POST /bots/:uuid/delete_data` | `DELETE /v2/bots/:bot_id/delete-data` | Method changed, path updated |
| `GET /bots/:uuid/screenshots` | `GET /v2/bots/:bot_id/screenshots` | Path parameter name changed |
| - | `GET /v2/bots/:bot_id/status` | New endpoint for lightweight status checks |
| - | `POST /v2/bots/batch` | New batch creation endpoint |
| - | `POST /v2/bots/scheduled` | New scheduled bot creation |
| - | `GET /v2/bots/scheduled` | New scheduled bot listing |
| - | `GET /v2/bots/scheduled/:bot_id` | New scheduled bot details |
| - | `PATCH /v2/bots/scheduled/:bot_id` | New scheduled bot update |
| - | `DELETE /v2/bots/scheduled/:bot_id` | New scheduled bot deletion |

### Calendar Endpoints

| v1 Endpoint | v2 Endpoint | Changes |
|------------|-------------|---------|
| `POST /calendars` | `POST /v2/calendars` | OAuth credentials required in request |
| `GET /calendars` | `GET /v2/calendars` | Response format changed |
| `GET /calendar_events` | `GET /v2/calendars/:calendar_id/events` | Path structure changed |
| - | `POST /v2/calendars/list-raw` | New endpoint to preview calendars |
| - | `GET /v2/calendars/:calendar_id` | New endpoint for calendar details |
| - | `PATCH /v2/calendars/:calendar_id` | New endpoint to update credentials |
| - | `DELETE /v2/calendars/:calendar_id` | New endpoint to delete connection |
| - | `POST /v2/calendars/:calendar_id/sync` | New endpoint to force sync |
| - | `POST /v2/calendars/:calendar_id/bots` | New endpoint to schedule bots for events |

## Request/Response Format Changes

### Response Structure

**v1 Response** (varied by endpoint):
```json
{
  "bot_id": "uuid",
  "status": "in_call_recording",
  ...
}
```

**v2 Response** (standardized):
```json
{
  "success": true,
  "data": {
    "bot_id": "uuid",
    "status": "in_call_recording",
    ...
  }
}
```

**Error Response** (v2):
```json
{
  "success": false,
  "error": "status code label",
  "message": "Human-readable error message",
  "code": "FST_ERR_BOT_NOT_FOUND_BY_ID",
  "statusCode": 404,
  "details": null
}
```

### Field Naming

Field naming conventions remain the same between v1 and v2:

- `bot_id`
- `created_at`
- `meeting_url`
- `bot_name`

**No changes needed** - field naming remains consistent between v1 and v2.

### Bot Creation Request

**v1**:
```json
{
  "meeting_url": "https://meet.google.com/...",
  "bot_name": "AI Notetaker",
  "recording_mode": "speaker_view",
  "start_time": "2025-01-20T14:00:00Z"  // Optional, for scheduling
}
```

**v2** (Immediate):
```json
{
  "meeting_url": "https://meet.google.com/...",
  "bot_name": "AI Notetaker",
  "recording_mode": "speaker_view",
  "transcription_enabled": true,
  "transcription_config": {
    "provider": "gladia"
  }
}
```

**v2** (Scheduled - separate endpoint):
```json
{
  "meeting_url": "https://meet.google.com/...",
  "bot_name": "AI Notetaker",
  "recording_mode": "speaker_view",
  "join_at": "2025-01-20T14:00:00Z"  // Required for scheduled bots
}
```

**Key Changes**:
- Scheduled bots use separate endpoint (`POST /v2/bots/scheduled`)
- `start_time` renamed to `join_at` for scheduled bots
- `transcription_enabled` and `transcription_config` are explicit in v2

## Error Handling Changes

### Error Codes

v2 uses standardized error codes with `FST_ERR_` prefix:

| v1 Error | v2 Error Code | Description |
|----------|---------------|-------------|
| `InvalidApiKey` | `FST_ERR_FORBIDDEN` | Invalid or missing API key |
| `BotNotFound` | `FST_ERR_BOT_NOT_FOUND_BY_ID` | Bot not found |
| `InsufficientTokens` | `FST_ERR_INSUFFICIENT_TOKENS` | Not enough tokens |
| `TooManyRequests` | `FST_ERR_TOO_MANY_REQUESTS` | Rate limit exceeded |
| - | `FST_ERR_BOT_ALREADY_EXISTS` | Duplicate bot detected |
| - | `FST_ERR_DAILY_BOT_CAP_REACHED` | Daily bot limit reached |
| - | `FST_ERR_BOT_STATUS` | Invalid bot status for operation |

### Error Response Format

**v1** (varied):
```json
{
  "error": "Bot not found"
}
```

**v2** (standardized):
```json
{
  "success": false,
  "error": "Not Found",
  "message": "Bot with ID 'uuid' not found",
  "code": "FST_ERR_BOT_NOT_FOUND_BY_ID",
  "statusCode": 404,
  "details": null
}
```

**Migration Step**: Update error handling code to check `success: false` and use `code` field for programmatic error handling.

## Webhook Changes

### Webhook Events

v2 introduces new webhook event types and improved payloads:

**New Events in v2**:
- `bot.status_change` - Bot status transitions
- `calendar.connection_created` - Calendar connection established
- `calendar.connection_updated` - Calendar credentials updated
- `calendar.connection_deleted` - Calendar connection removed
- `calendar.connection_error` - Calendar sync errors
- `calendar.events_synced` - Calendar events synced
- `calendar.event_created` - New calendar event detected
- `calendar.event_updated` - Calendar event modified
- `calendar.event_cancelled` - Calendar event cancelled

**Enhanced Events**:
- `bot.completed` - More detailed payload with error information
- `bot.failed` - Standardized error codes and messages

### Webhook Payload Structure

**v1** (varied by event):
```json
{
  "event": "bot.completed",
  "bot_id": "uuid",
  "status": "completed",
  ...
}
```

**v2** (standardized):
```json
{
  "event": "bot.completed",
  "data": {
    "bot_id": "uuid",
    "status": "completed",
    "error_code": null,
    "error_message": null,
    ...
  },
  "sent_at": "2025-01-20T14:00:00Z"
}
```

### Callbacks

v2 introduces **callbacks** - bot-specific HTTP POST/PUT requests separate from account-level webhooks:

- Configured per bot via `callback_config`
- Only sent for `bot.completed` and `bot.failed` events
- Uses the same payload structure as webhooks

**Migration Step**: Update webhook handlers to:
1. Check `event` field (same as v1, but new event types added)
2. Access data via `data` object
3. Handle new calendar webhook events
4. Consider implementing callbacks for bot-specific notifications

## Transcription Changes

v2 introduces significant improvements to transcription handling, providing better security, flexibility, and access to raw transcription data.

### Storage and Access Model

**v1 Transcription**:
- Transcription data embedded in webhook payloads
- No access to raw provider responses
- No transcription ID tracking

**v2 Transcription**:
- **S3-based storage**: All transcriptions stored as JSON files in S3
- **Presigned URLs**: Access transcriptions via secure, time-limited presigned URLs
- **Raw transcription access**: Full provider response preserved (includes LLM summaries if configured)
- **Transcription ID tracking**: Each transcription has a unique `provider_id` (useful for BYOK users)
- **Standardized output**: Consistent `output_transcription.json` format regardless of provider

### Transcription Files

v2 creates multiple transcription artifacts:

1. **Raw Transcription** (`raw_transcription.json`):
   - Contains the complete, unmodified response from the transcription provider
   - Includes all custom parameters you configured (e.g., LLM summaries, language detection)
   - Preserves provider-specific metadata
   - Multiple transcription chunks are combined into a single file
   - Accessible via presigned URL in bot artifacts
   - **Note**: Raw transcriptions are presented as an array without time duration offsets or speaker diarization. They're best used alongside the final `output_transcription.json` which includes proper timestamp adjustments and speaker mappings.

2. **Output Transcription** (`output_transcription.json`):
   - Standardized format across all providers
   - Diarized with speaker names mapped from meeting participants
   - Timestamps adjusted for multi-chunk transcriptions
   - Accessible via presigned URL in bot artifacts

### Accessing Transcriptions

**v1** (embedded in webhook):
```json
{
  "event": "complete",
  "bot_id": "uuid",
  "transcript": [
    {
      "speaker": "John Doe",
      "text": "Hello everyone",
      "start_time": 0.5,
      "end_time": 2.1
    }
  ]
}
```

**v2** (via presigned URLs):
```json
{
  "event": "bot.completed",
  "data": {
    "bot_id": "uuid",
    "raw_transcription": "https://s3.amazonaws.com/...",
    "transcription": "https://s3.amazonaws.com/...",
    "transcription_ids": ["gladia-job-12345"],
    "transcription_provider": "gladia"
  }
}
```

### Transcription IDs for BYOK Users

v2 provides `transcription_ids` as an array of provider job IDs in bot details and webhook payloads:

- **Useful for BYOK (Bring Your Own Key)**: Track your own transcription jobs with the provider
- **Error correlation**: Match transcription errors to specific provider job IDs
- **Multi-chunk support**: Each audio chunk gets its own provider ID

**Example** (from bot details or webhook):
```json
{
  "transcription_ids": ["gladia-job-12345", "gladia-job-12346"],
  "transcription_provider": "gladia"
}
```

### Custom Parameters and LLM Summaries

v2 preserves all custom parameters you pass to the transcription provider:

**Request**:
```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_parameters": {
      "llm_summary": true,
      "summary_prompt": "Summarize this meeting",
      "language_detection": true
    }
  }
}
```

**Raw Transcription Response** (in `raw_transcription.json`):
```json
{
  "bot_id": "uuid",
  "transcriptions": [
    {
      "transcription": {
        "utterances": [...],
        "summary": "Meeting discussed Q4 goals...",  // LLM summary if configured
        "languages": ["en", "es"],
        "metadata": {...}
      }
    }
  ]
}
```

### Security Improvements

**v1**: Transcription data sent directly in webhook payloads (potential size limits, security concerns)

**v2**: 
- Transcriptions stored securely in S3
- Access via presigned URLs with expiration
- No sensitive data in webhook payloads
- Better handling of large transcriptions
- Supports multi-chunk recordings without payload size issues

### Migration Steps

1. **Update Webhook Handlers**:
   - Instead of reading transcript from webhook payload, fetch from presigned URL
   - Handle both `raw_transcription` and `transcription` artifacts
   - Download and parse JSON files from S3

2. **Handle Presigned URLs**:
   - Presigned URLs expire after a set time (typically 24 hours)
   - Download transcriptions promptly after receiving webhook
   - Store transcriptions in your own storage if needed long-term

3. **Use Transcription IDs** (if BYOK):
   - Access `transcription_ids` array from bot details or webhook payload
   - Correlate with your own provider job tracking
   - Use for error handling and debugging

4. **Leverage Raw Transcription**:
   - Access LLM summaries and custom provider features
   - Use raw data for custom processing
   - Preserve provider-specific metadata

**Example Migration**:

**v1 Code**:
```javascript
webhookHandler(event) {
  const transcript = event.transcript; // Direct access
  processTranscript(transcript);
}
```

**v2 Code**:
```javascript
webhookHandler(event) {
  // Get transcription URL from webhook payload
  const transcriptionUrl = event.data.transcription;
  
  if (transcriptionUrl) {
    // Download from presigned URL
    const response = await fetch(transcriptionUrl);
    const transcription = await response.json();
    
    processTranscript(transcription.result.utterances);
  }
}
```

## Zoom Credentials and AAN Attribution

v2 introduces the [Credentials API](/docs/api-v2/authenticated-bots/zoom/credentials) for secure storage of Zoom SDK credentials and OAuth tokens. This replaces the v1 pattern of passing credentials with every bot request.

### Why This Matters: Active Apps Notifier (AAN)

Zoom's [Active Apps Notifier](https://developers.zoom.us/docs/meeting-sdk/ui-notices/#active-apps-notifier-aan-use-case) displays which app is accessing meeting content. The app name shown is determined by the SDK credentials used to initialize the session. During Marketplace review, Zoom requires the AAN to display **your** app name — not "Meeting Baas".

### v1: SDK Credentials Per Request

In v1, you pass your SDK credentials with every bot request:

```json
{
  "meeting_url": "https://zoom.us/j/123456789",
  "bot_name": "Recording Bot",
  "zoom_sdk_id": "YOUR_SDK_KEY",
  "zoom_sdk_pwd": "YOUR_SDK_SECRET",
  "zoom_obf_token_url": "https://your-api.com/zoom/obf-token"
}
```

This works but requires sending secrets with every API call.

### v2: Store Once, Reference by ID

In v2, store your credentials once and reference them by ID:

**Step 1: Create a credential** (one-time setup via API or [Dashboard](https://app.meetingbaas.com)):

```bash
curl -X POST "https://api.meetingbaas.com/v2/zoom-credentials" \
     -H "Content-Type: application/json" \
     -H "x-meeting-baas-api-key: YOUR-API-KEY" \
     -d '{
           "name": "Production Zoom App",
           "client_id": "YOUR_ZOOM_CLIENT_ID",
           "client_secret": "YOUR_ZOOM_CLIENT_SECRET"
         }'
```

**Step 2: Reference in bot requests:**

```json
{
  "bot_name": "Recording Bot",
  "meeting_url": "https://zoom.us/j/123456789",
  "zoom_config": {
    "credential_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "obf_token_url": "https://your-api.com/zoom/obf-token"
  }
}
```

### Field Mapping

| v1 Field | v2 Equivalent | Notes |
|----------|---------------|-------|
| `zoom_sdk_id` | Stored in credential | No longer passed per-request |
| `zoom_sdk_pwd` | Stored in credential | No longer passed per-request |
| `zoom_obf_token` | `zoom_config.obf_token` | Moved into `zoom_config` object |
| `zoom_obf_token_url` | `zoom_config.obf_token_url` | Moved into `zoom_config` object |
| `zoom_obf_token_user_id` | `zoom_config.credential_id` or `zoom_config.credential_user_id` | v2 uses unified Credentials API instead of separate OAuth connections |
| `zoom_access_token_url` | `zoom_config.zak_token_url` | Renamed, moved into `zoom_config` |

### Migration Steps

1. **Create credentials in v2**: Store your Zoom app's SDK credentials ([how to find them](https://developers.zoom.us/docs/meeting-sdk/get-credentials/#get-meeting-sdk-credentials)) via `POST /v2/zoom-credentials` or the Dashboard
2. **Update bot requests**: Replace `zoom_sdk_id`/`zoom_sdk_pwd` with `zoom_config.credential_id`
3. **Move OBF config**: Move `zoom_obf_token`/`zoom_obf_token_url` into the `zoom_config` object
4. **Migrate OAuth connections**: If using v1's `zoom_obf_token_user_id`, create user-type credentials in v2 and switch to `zoom_config.credential_id`

<Callout>
v2 credentials are encrypted at rest with AES-256-GCM. Secrets are never returned in API responses. This is more secure than passing credentials with every request in v1.
</Callout>

## Calendar Integration Changes

### OAuth Model

Both v1 and v2 use a **bring-your-own-credentials** model where you create and manage your own OAuth applications.

**Key Difference in v2**:
- v2 requires you to provide OAuth credentials (`oauth_client_id`, `oauth_client_secret`, `oauth_refresh_token`) when creating calendar connections
- v1 only required the `refresh_token` (client credentials were managed separately)
- v2 gives you more control by requiring explicit credential management

### Calendar Connection Creation

**v1**:
```json
POST /calendars
{
  "platform": "google",
  "refresh_token": "user_refresh_token"
}
```

**v2**:
```json
POST /v2/calendars
{
  "calendar_platform": "google",
  "oauth_client_id": "your_client_id",
  "oauth_client_secret": "your_client_secret",
  "oauth_refresh_token": "user_refresh_token",
  "raw_calendar_id": "primary"
}
```

**Key Changes**:
- Must provide your own OAuth `client_id` and `client_secret`
- Must specify `raw_calendar_id` (use `POST /v2/calendars/list-raw` to get available calendars)
- Microsoft requires `oauth_tenant_id` (defaults to `"common"`)

**Migration Step**: 
1. Create OAuth applications with Google/Microsoft (see [Calendar Integration Guide](/docs/api-v2/getting-started/calendars))
2. Implement OAuth flow to get user refresh tokens
3. Recreate all calendar connections in v2 with new credentials

## Token Import from v1

v2 allows you to import your remaining tokens from v1, ensuring a smooth transition without losing your token balance.

### How to Import Tokens

1. **Access Token Settings**: Navigate to Settings > Usage in the v2 dashboard
2. **Click "Import from v1"**: This opens the import dialog
3. **Check Available Tokens**: The dialog shows your available v1 token balance
4. **Enter Amount**: Specify how many tokens to import (can import all or a portion)
5. **Confirm Import**: Tokens are immediately added to your v2 team's balance

### Important Notes

- **UI Only**: Token import is only available via the dashboard UI, not through the API
- **Flexible Import**: You can import tokens multiple times at your own pace - import all at once or in smaller batches as needed
- **Team-Based**: Imported tokens go to your current team's balance
- **Irreversible**: Once imported, tokens cannot be transferred back to v1
- **No Expiration**: Imported tokens don't expire and work the same as purchased tokens

## Data Migration

<Callout type="warn">
  **No Automatic Data Migration**: Meeting BaaS v2 does **not** automatically migrate data from v1. You'll need to:
</Callout>

### What's NOT Migrated

- **Bot Data**: Historical bot recordings, transcriptions, and metadata
- **Calendar Connections**: All calendar connections must be recreated
- **Scheduled Bots**: All scheduled bots must be recreated
- **Webhook Configurations**: Webhook endpoints must be reconfigured

### What You Need to Do

1. **Import Tokens** (if applicable):
   - Import remaining tokens from v1 (see [Token Import](#token-import-from-v1) above)
   - This ensures you don't lose your token balance

2. **Export Important Data** (if needed):
   - Download any bot recordings or transcriptions you need to keep
   - Note any scheduled bot configurations
   - Document calendar connection mappings

3. **Recreate Calendar Connections**:
   - Set up OAuth applications (see [Calendar Integration Guide](/docs/api-v2/getting-started/calendars))
   - Reconnect all user calendars via v2 API
   - Reschedule any calendar-based bots

4. **Recreate Scheduled Bots**:
   - List all active scheduled bots in v1
   - Recreate them in v2 using `POST /v2/bots/scheduled`

5. **Update Webhook Endpoints**:
   - Configure webhook endpoints in v2
   - Update webhook handlers to support new event types

## Step-by-Step Migration Checklist

### Phase 1: Preparation

- [ ] Review v2 API documentation
- [ ] Set up OAuth applications for calendar integration (if using calendars)
- [ ] Export any critical data from v1
- [ ] Test v2 API with a new API key in a development environment

### Phase 2: Code Updates

- [ ] Update base URL from `/bots` to `/v2/bots`
- [ ] Update authentication to use only `x-meeting-baas-api-key` header
- [ ] Update request/response parsing for standardized format
- [ ] Update error handling for new error codes
- [ ] Separate immediate and scheduled bot creation logic
- [ ] Update webhook handlers for new event structure
- [ ] Implement calendar OAuth flow (if using calendars)
- [ ] Store Zoom SDK credentials via `/v2/zoom-credentials` or Dashboard (if using Zoom)
- [ ] Replace `zoom_sdk_id`/`zoom_sdk_pwd` with `zoom_config.credential_id`
- [ ] Move OBF token config into `zoom_config` object

### Phase 3: Testing

- [ ] Test bot creation (immediate)
- [ ] Test bot creation (scheduled)
- [ ] Test bot listing and filtering
- [ ] Test bot status checks
- [ ] Test bot leave operation
- [ ] Test bot data deletion
- [ ] Test webhook delivery
- [ ] Test calendar integration (if using)
- [ ] Test error scenarios

### Phase 4: Deployment

- [ ] Deploy updated code to staging
- [ ] Monitor webhook delivery
- [ ] Verify calendar sync (if using)
- [ ] Deploy to production
- [ ] Monitor for issues

### Phase 5: Data Migration

- [ ] Recreate calendar connections in v2
- [ ] Reschedule any calendar-based bots
- [ ] Recreate scheduled bots in v2
- [ ] Configure webhook endpoints in v2
- [ ] Verify all integrations are working

## Common Migration Issues

### Issue: "Invalid API Key"

**Solution**: Ensure you're using the `x-meeting-baas-api-key` header (not JWT or legacy header).

### Issue: "Field not found" errors

**Solution**: Verify that you're using the correct field names from the API response. Field naming conventions are consistent between v1 and v2.

### Issue: Webhooks not received

**Solution**: 
1. Verify webhook endpoint is configured in v2
2. Check webhook payload structure matches v2 format
3. Ensure your endpoint can handle new event types

### Issue: Calendar connection fails

**Solution**:
1. Verify OAuth credentials are correct
2. Ensure refresh token includes `offline_access` scope (Microsoft) or `access_type=offline` (Google)
3. Check that Google Calendar API is enabled in your Google Cloud project

### Issue: Scheduled bots not executing

**Solution**:
1. Verify `join_at` is in the future
2. Check bot status via `GET /v2/bots/scheduled/:bot_id`
3. Ensure sufficient tokens are available at execution time

## Getting Help

If you encounter issues during migration:

1. **Documentation**: Check the [v2 API Reference](/docs/api-v2/reference)
2. **Error Codes**: See [Error Codes Guide](/docs/api-v2/error-codes)
3. **Support**: Visit [Support Center](https://dashboard.meetingbaas.com/support-center)
4. **Community**: Join our Discord server

## Next Steps

After completing migration:

1. **Monitor**: Keep an eye on webhook delivery and error rates
2. **Optimize**: Take advantage of v2 features like batch operations
3. **Update**: Keep your integration updated with new v2 features

---

<Callout type="info">
  Both v1 and v2 APIs will continue to run in parallel. You can migrate at your own pace, but we recommend migrating to v2 to take advantage of improved features and better error handling.
</Callout>



---

## New Features

Discover all the enhancements and improvements in Meeting BaaS API v2

### Source: ./content/docs/api-v2/new-features.mdx


Meeting BaaS v2 introduces significant improvements across security, transparency, developer experience, and feature availability. This document highlights the key enhancements that make v2 a compelling upgrade from v1.

## Microsoft Teams Authenticated Bots

v2 lets bots join Microsoft Teams as **authenticated Microsoft 365 users** with stored credentials, instead of only as anonymous guests.

**v1**: Anonymous Teams joins only — bots failed on meetings restricted to signed-in users and waited in the lobby as guests.

**v2**:
- **Authenticated joins**: Bots sign in as a real Microsoft 365 user (email + password) from a tenant you control, so they can join meetings restricted to signed-in / in-organization users and get admitted past the lobby.
- **No SAML, no certificates**: Teams sign-in is credential-based — there's no identity provider, keypair, or SSO profile to configure. The one requirement is an MFA-free account.
- **Teams Workspaces & Teams Logins**: New `/v2/teams-workspaces` and `/v2/teams-logins` resources group your Microsoft 365 tenant and the accounts bots sign in as. Passwords are encrypted at rest with AES-256-GCM and are never returned.
- **Round-robin pools**: Group logins by `email_group` and the dispatcher assigns the least-loaded active login (up to 20 concurrent sessions each by default). Add logins to scale capacity linearly.
- **Configurable fallback**: Per bot, choose to `fail` (default) or fall back to an `anonymous` join when the pool is saturated.
- **Utilization**: `GET /v2/teams-logins/utilization` reports live pool concurrency so you can stay ahead of saturation.

### Benefits

- Record Teams meetings that block anonymous guests
- Get admitted past the lobby as an organization member
- Scale authenticated capacity by adding logins

See the [Microsoft Teams Authentication guide](/docs/api-v2/authenticated-bots/teams) to get started.

## Google Meet Authenticated Bots

v2 lets bots join Google Meet as **authenticated Google Workspace users** via SAML SSO, instead of only as anonymous guests.

**v1**: Anonymous Meet joins only — bots failed on meetings restricted to signed-in or in-organization users and had to wait for manual admission.

**v2**:
- **Authenticated joins**: Bots sign in as a real Google Workspace user from a domain you control, so they can join meetings restricted to signed-in / organizational users.
- **Waiting-room bypass**: Invite a login's Google Group (`email_group`) to a meeting and the assigned bot lands in Meet's verified queue, skipping the waiting room.
- **Meet Workspaces & Meet Logins**: New `/v2/meet-workspaces` and `/v2/meet-logins` resources manage your SAML SSO configuration and the Workspace user identities bots sign in as. Meeting BaaS acts as the SAML IdP; keys are encrypted at rest with AES-256-GCM and the private key is never returned.
- **Round-robin pools**: Group logins by `email_group` and the dispatcher assigns the least-loaded active login (up to 20 concurrent sessions each by default). Add logins to scale capacity linearly.
- **Configurable fallback**: Per bot, choose to `fail` (default) or fall back to an `anonymous` join when the pool is saturated.
- **Utilization & alerts**: `GET /v2/meet-logins/utilization` reports live pool concurrency, with `Meet Login Utilization` and `Meet Login Unavailable` alert types to warn you before saturation.

### Benefits

- Record meetings that block anonymous guests
- Skip waiting rooms for fully unattended recording
- Scale authenticated capacity by adding logins, with visibility into headroom

See the [Google Meet Authentication guide](/docs/api-v2/authenticated-bots/meet) to get started.

## Enhanced Webhook Management

v2 provides enterprise-grade webhook management with multiple endpoints, signing, and rotation capabilities.

### Multiple Webhook Endpoints

**v1**: Single webhook URL per account

**v2**: 
- Create multiple webhook endpoints per team
- Each endpoint can subscribe to different event types
- Name and organize endpoints for better management
- Enable/disable endpoints without deletion
- Perfect for routing different events to different systems

### Webhook Security

**v1**: Basic webhook delivery

**v2**:
- **Webhook Signing**: All webhooks are cryptographically signed using SVIX
- **Secret Rotation**: Rotate webhook secrets without downtime
- **Message History**: View and resend failed webhook deliveries
- **Delivery Tracking**: Monitor webhook delivery status and retry failed messages

### Benefits

- Route different events to different systems (e.g., `bot.completed` to analytics, `calendar.event_created` to scheduling system)
- Rotate secrets for security compliance
- Debug webhook issues with message history
- Ensure reliable delivery with automatic retries

## Multiple API Keys

v2 enables better API key management for teams and applications.

### Key Features

**v1**: Single API key per account

**v2**:
- **Multiple API Keys**: Create multiple named API keys
- **Permission Types**: 
  - **Full Access**: Read, write, and delete operations
  - **Sending Access**: Write-only for bot creation endpoints (perfect for webhook-only integrations)

### Use Cases

- Separate keys for production and staging environments
- Create read-only keys for monitoring dashboards
- Use "Sending Access" keys for webhook-only integrations

## Teams-First Design

v2 is built around teams, enabling better collaboration and organization.

### Team Features

**v1**: Account-based (single user focus)

**v2**:
- **Team Organization**: All resources (bots, calendars, API keys) belong to teams
- **Team Members**: Invite team members with different roles (owner, admin, member)
- **Team Switching**: Switch between multiple teams in the dashboard
- **Team-Level Limits**: Daily bot caps, calendar limits, and rate limits are per-team
- **Team-Level Features**: Plans and features are configured per team

### Benefits

- Organize resources by project or department
- Collaborate with team members
- Manage multiple projects with separate teams
- Better access control and permissions

## Advanced Token Management

v2 provides comprehensive token management with transparency and automation.

### Automatic Token Refilling

**v1**: Manual token purchases

**v2**:
- **Auto-Refill**: Automatically purchase tokens when balance drops below threshold
- **Configurable Threshold**: Set your preferred minimum token balance
- **Token Pack Selection**: Choose which token pack to auto-purchase
- **Zero Downtime**: Never run out of tokens with automatic refilling

### Token Reminders

**v1**: No reminder system

**v2**:
- **Email Reminders**: Get notified when token balance is low
- **Configurable Threshold**: Set reminder threshold
- **Custom Email**: Configure reminder email address
- **Proactive Management**: Stay ahead of token depletion

### Token Consumption Transparency

**v1**: Limited visibility into token usage

**v2**:
- **Bot-Level Tracking**: See exact token consumption per bot
- **Breakdown by Type**: 
  - Recording tokens
  - Transcription tokens (or BYOK transcription tokens)
  - Streaming input/output tokens
- **Reserved Tokens**: See tokens reserved by active bots
- **Usage Dashboard**: Track total tokens consumed, available, and reserved

### Token Import from v1

**v1**: Tokens locked in v1 account

**v2**:
- **Flexible Import**: Import your remaining v1 tokens to v2 at your own pace - you can import multiple times as needed
- **Team-Based**: Imported tokens go to your team's balance
- **Flexible Amount**: Import all or a portion of your v1 tokens
- **Seamless Migration**: Continue using tokens without interruption

## Improved Transcription

v2 offers enhanced transcription capabilities with better models and more flexibility.

### Transcription Provider

**v1**: Basic transcription with limited options

**v2**:
- **Gladia Integration**: Enhanced transcription model with better accuracy
- **Custom Parameters**: Configure advanced transcription features:
  - **LLM Summaries**: Get AI-generated meeting summaries
  - **Language Detection**: Automatic language identification
  - **Translation**: Translate transcriptions to multiple languages
  - **Custom Vocabulary**: Improve accuracy for domain-specific terms
  - **Subtitles**: Generate subtitles in multiple formats
- **BYOK Support**: Use your own transcription provider API keys (saves tokens)

### Transcription Access

**v1**: Transcription embedded in webhook payloads

**v2**:
- **Raw Transcription**: Access complete provider response (includes LLM summaries, metadata)
- **Standardized Output**: Consistent transcription format across all providers
- **S3 Storage**: Secure storage of transcription with presigned URLs
- **Transcription IDs**: Track transcription jobs for BYOK users

## Standardized Request/Response Handling

v2 provides consistent, predictable API responses.

### Response Format

**v1**: Varied response structures across endpoints

**v2**:
- **Standardized Structure**: All responses follow `{success, data, error}` format
- **Consistent Error Format**: Uniform error responses with codes and messages
- **Better Error Codes**: Programmatic error codes (e.g., `FST_ERR_BOT_NOT_FOUND_BY_ID`)
- **Type Safety**: OpenAPI schemas for all endpoints

### Benefits

- Easier error handling in your code
- Better API documentation
- Consistent developer experience
- Type-safe integrations

## Integrated Support System

v2 includes a built-in support system for better customer service.

### Support Tickets

**v1**: External support channels

**v2**:
- **In-App Support**: Create support tickets directly from the dashboard
- **Bot-Specific Tickets**: Link tickets to specific bots for context
- **Screenshot Attachments**: Attach screenshots and files to tickets
- **Ticket Types**: 
  - Bug reports
  - Feature requests
  - General support
  - Billing inquiries
- **Status Tracking**: Track ticket status (open, in progress, resolved, closed)
- **Message Threads**: Maintain conversation history in tickets

### Benefits

- Faster support response times
- Better context with bot-specific tickets
- Feature request feedback loop
- Integrated support experience

## Invoice Management

v2 provides direct access to billing information.

### Invoice Features

**v1**: Invoices via email only

**v2**:
- **Dashboard Access**: View all invoices directly in the dashboard
- **Download PDFs**: Download invoice PDFs
- **Hosted Invoices**: Access Stripe-hosted invoice pages
- **Payment History**: Track payment status and history
- **Billing Information**: Manage billing details and payment methods

### Benefits

- Easy access to billing records
- Better expense tracking
- Simplified accounting
- Self-service billing management

## Automatic Data Deletion

v2 includes automatic data retention and deletion for compliance and cost management.

### Data Retention

**v1**: Manual data management

**v2**:
- **Automatic Deletion**: Data automatically deleted after retention period
- **Plan-Based Retention**: 
  - Pay-as-you-go: 3 days
  - Pro: 7 days
  - Scale: 14 days
  - Enterprise: 30 days
- **Bot Data Protection**: Bots with open support tickets are protected from deletion
- **Manual Deletion**: Delete data early via API if needed

### Benefits

- Compliance with data retention policies
- Automatic cleanup
- Protection for active support cases

## Calendar Integration for All Plans

v2 makes calendar integration available to all users, not just enterprise.

### Calendar Availability

**v1**: Calendar integration was enterprise-only

**v2**:
- **Pay-as-You-Go**: 2 calendar integrations included
- **Pro**: 10 calendar integrations
- **Scale**: 100 calendar integrations
- **Enterprise**: 1,000+ calendar integrations

### Enhanced Calendar Features

- **Bring-Your-Own-Credentials**: Use your own OAuth applications
- **Multiple Connections**: Connect multiple calendars per team
- **Better Sync**: Improved calendar event synchronization
- **Webhook Events**: Rich calendar webhook events for real-time updates

## Scheduled Bots Management

v2 provides full lifecycle management for scheduled bots.

### Scheduled Bot Features

**v1**: Basic scheduling with `start_time` parameter

**v2**:
- **Dedicated Endpoints**: Separate endpoints for scheduled bots
- **Update Support**: Modify scheduled bot configuration before execution
- **Delete Support**: Cancel scheduled bots before they execute
- **Status Tracking**: Track scheduled bot status (scheduled, active, completed, cancelled, failed)
- **Batch Operations**: Create multiple scheduled bots in one request

### Benefits

- Better control over scheduled meetings
- Update meetings that change
- Cancel unnecessary scheduled bots
- Manage recurring meetings efficiently

## Batch Operations

v2 enables efficient bulk operations.

### Batch Features

**v1**: One bot per request

**v2**:
- **Batch Bot Creation**: Create up to 100 bots in a single request
- **Batch Scheduled Bots**: Create multiple scheduled bots at once
- **Partial Success**: Get detailed results for each bot in the batch
- **Error Mapping**: Map errors to specific items in the batch

### Benefits

- Faster bulk operations
- Reduced API calls
- Better error handling
- Efficient onboarding workflows

## Enhanced Error Handling

v2 provides detailed, actionable error information.

### Error Improvements

**v1**: Generic error messages

**v2**:
- **Standardized Error Codes**: Consistent error codes (e.g., `FST_ERR_INSUFFICIENT_TOKENS`)
- **Detailed Messages**: Human-readable error messages
- **Error Context**: Additional error details when available
- **HTTP Status Codes**: Proper HTTP status codes for each error type

### Bot Process Errors

v2 includes comprehensive bot process error documentation:
- Normal end reasons (e.g., `BOT_REMOVED`, `NO_ATTENDEES`)
- Error end reasons (e.g., `BOT_NOT_ACCEPTED`, `TIMEOUT_WAITING_TO_START`)
- Transcription errors (e.g., `TRANSCRIPTION_FAILED`)
- Platform-specific errors (Zoom, Meet, Teams)

## Improved Deduplication

v2 provides better protection against duplicate bots.

### Deduplication Features

**v1**: Basic deduplication

**v2**:
- **Configurable**: Control deduplication per bot with `allow_multiple_bots` flag
- **Lock Window**: 4-minute lock window prevents race conditions
- **Clear Errors**: `BOT_ALREADY_EXISTS` error with helpful message
- **Fail-Open**: System continues to work even if deduplication check fails

## Rate Limiting Transparency

v2 provides clear rate limiting with per-team configuration.

### Rate Limiting Features

**v1**: Limited rate limiting visibility

**v2**:
- **Per-Team Limits**: Rate limits configured per team/plan
- **Per-Second Limits**: Clear per-second rate limit configuration
- **GET Request Exclusion**: GET requests don't count toward rate limits
- **Clear Error Messages**: `FST_ERR_TOO_MANY_REQUESTS` with retry information
- **Dashboard Display**: See rate limits in the dashboard

## Better Developer Experience

v2 focuses on making integration easier and more reliable.

### API Improvements

- **Better Documentation**: Comprehensive guides and examples
- **Error Codes**: Programmatic error handling
- **Webhook Reliability**: Message history and resend capabilities

### Dashboard Features

- **Bot Details**: Comprehensive bot information with token breakdown
- **Status History**: Track bot status changes over time
- **Artifact Management**: Easy access to recordings, transcriptions, and screenshots
- **Support Integration**: Create support tickets directly from bot details
- **Team Management**: Easy team switching and member management

## Summary

v2 represents a significant upgrade in:

- **Security**: Webhook signing, secret rotation, multiple API keys
- **Transparency**: Bot-level token tracking, detailed error codes, status history
- **Automation**: Auto-refill, token reminders, automatic data deletion
- **Flexibility**: Multiple webhooks, multiple API keys, team organization
- **Accessibility**: Calendar integration on all plans, better support system
- **Developer Experience**: Standardized responses, better errors, comprehensive documentation

These improvements make v2 the clear choice for new integrations and provide compelling reasons to migrate from v1.



---

## Create multiple bots

### Source: ./content/docs/api-v2/reference/bots/batchCreateBots.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create multiple bots in a single request with partial success support.
    
    Processes each bot creation request sequentially (index 0, 1, 2...). Each item is validated and processed independently. If some bots fail to create, the request still returns 201 with a `data` array containing successful creations and an `errors` array containing failures. Each error includes the `index` of the failed item in the original request array.
    
    **Processing Order:** Items are processed in the order they appear in the request array. Each item goes through the same validation and checks as a single bot creation: platform detection, transcription key availability, daily bot cap check, token availability check, and deduplication lock acquisition.
    
    **Partial Success:** The response always has `success: true`, even if all items fail. Check the `errors` array to identify failed items. The `data` array contains successfully created bots with their `bot_id` and preserved `extra` metadata. The `errors` array contains failed items with `index`, `code`, `message`, `details`, and preserved `extra` metadata.
    
    **Daily Bot Cap:** The daily bot cap is checked per item, not per batch. If the cap is reached mid-batch, subsequent items will fail with `DAILY_BOT_CAP_REACHED` error. The cap is based on bots created in the last 24 hours.
    
    **Token Reservation:** Tokens are reserved individually for each successful bot creation (0.5 tokens per bot). If token availability becomes insufficient mid-batch, subsequent items will fail with `INSUFFICIENT_TOKENS`.
    
    **Error Index Mapping:** Each error includes an `index` field (0-based) that corresponds to the item's position in the request array. Use this to correlate errors with your original request. Validation errors include detailed validation issues in the `details` field.
    
    **Error Isolation:** Each bot creation is processed independently. If one bot creation fails, it does not affect other bots in the batch. Failed items are included in the `errors` array while successful items are in the `data` array.
    
    Returns 201 with partial success response. All items may succeed, all may fail, or any combination. Always check both `data` and `errors` arrays.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/batch","method":"post"}]} />


---

## Create multiple scheduled bots

### Source: ./content/docs/api-v2/reference/bots/batchCreateScheduledBots.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create multiple scheduled bots in a single request with partial success support.
    
    Processes each scheduled bot creation request sequentially. Each item is validated and processed independently. Token reservation and daily bot cap checks are NOT performed at creation time - they are performed when each bot actually joins the meeting.
    
    **Processing Order:** Items are processed in the order they appear in the request array. Each item goes through validation: platform detection, transcription key availability, and join time validation. Unlike immediate bot creation, daily bot cap and token availability are not checked at creation time.
    
    **Partial Success:** The response always has `success: true`, even if all items fail. Check the `errors` array to identify failed items. The `data` array contains successfully scheduled bots with their `bot_id` and preserved `extra` metadata.
    
    **Join Time Validation:** Each scheduled bot's `join_at` time must be in the future (at least 1 minute ahead). If a join time is invalid, that item will fail with a validation error, but other items will continue processing.
    
    **Error Scenarios:** 
    - Validation errors: Invalid join time, invalid meeting URL, invalid configuration
    - Platform detection failures: `INVALID_MEETING_PLATFORM`
    - System failures: `BOT_CREATE_FAILED`
    
    **Note:** Daily bot cap and token availability are checked when each bot joins, not at creation time. If these checks fail at join time, the bot will transition to `failed` status and send a failure webhook.
    
    Returns 201 with partial success response. All items may succeed, all may fail, or any combination.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled/batch","method":"post"}]} />


---

## Create a bot

### Source: ./content/docs/api-v2/reference/bots/createBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create a bot to join a meeting immediately.
    
    The bot will automatically join the meeting, request recording permissions, and start recording once accepted. You can provide a bot-specific callback URL to receive bot.completed and bot.failed events for this bot (in addition to your account's webhooks). The bot will send webhook events for status changes, completion, and failures.
    
    Returns a `bot_id` (UUID) that you can use to track status, retrieve meeting data, and manage the bot. The bot will be queued immediately and join the meeting as soon as possible (may take up to 2 minutes depending on availability of bot slots).
    
    **Token Reservation:** 0.5 tokens are reserved immediately upon creation. These tokens will be consumed based on the bot's duration and outcome. If the bot fails due to user-responsible errors (`BOT_NOT_ACCEPTED`, `TIMEOUT_WAITING_TO_START`), recording tokens will be charged based on the time spent in the waiting room.
    
    **Deduplication:** By default, multiple bots can join the same meeting URL. Set `allow_multiple_bots: false` to prevent duplicate bots within 5 minutes. The deduplication check expires after 5 minutes, allowing a new bot to join the same meeting URL after that period.
    
    **Rate Limits:** Subject to your API key's rate limits and your team's daily bot cap. The daily bot cap is checked before token reservation. If the cap is reached, the request will fail with a 429 status code.
    
    **Error Scenarios:**
    - `402 Payment Required`: Insufficient tokens available
    - `409 Conflict`: Bot already exists for the same meeting URL (when `allow_multiple_bots` is false)
    - `429 Too Many Requests`: Daily bot cap reached or rate limit exceeded

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots","method":"post"}]} />


---

## Create scheduled bot

### Source: ./content/docs/api-v2/reference/bots/createScheduledBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Schedule a bot to join a meeting at a specific time in the future.
    
    The bot will automatically join the meeting at the specified `join_at` time (ISO 8601 timestamp). You can provide a callback URL to receive events for this bot. The bot configuration is stored immediately, but token reservation and daily bot cap checks are performed when the bot actually joins the meeting.
    
    **Scheduling:** The `join_at` timestamp must be in the future (at least 1 minute ahead). The bot will automatically attempt to join the meeting at the specified time. There may be a small processing delay (typically less than a minute).
    
    **Token Reservation:** Tokens are NOT reserved at creation time. Token availability and daily bot cap are checked when the bot actually joins the meeting. If tokens are insufficient or the daily cap is reached at join time, the bot will fail with an appropriate error and transition to `failed` status.
    
    **Deduplication:** Deduplication is checked when the bot joins, not at creation time. This means you can schedule multiple bots for the same meeting URL, but only one will successfully join (unless `allow_multiple_bots` is true).
    
    **Status:** The scheduled bot starts in `scheduled` status and transitions to `completed` when the bot instance is created and queued to join. If the bot fails to join, it transitions to `failed` status.
    
    **Updates and Deletions:** Scheduled bots can be updated or deleted as long as they are in `scheduled` status and the join time is at least 4 minutes in the future. This ensures the bot can be modified before it starts processing.
    
    Returns a `bot_id` (UUID) that you can use to track and manage the scheduled bot. This UUID will be reused as the bot's UUID when it actually joins.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled","method":"post"}]} />


---

## Delete bot data

### Source: ./content/docs/api-v2/reference/bots/deleteBotData.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Permanently delete all bot data including recordings, transcripts, summaries, and screenshots.
    
    This operation is irreversible. All artifacts (video, audio, transcription, diarization, screenshots) will be permanently deleted. Optionally delete transcription data from the transcription provider as well using the `delete_transcription` query parameter.
    
    **Data Deletion:** 
    - All artifacts (video, audio, transcription, diarization, screenshots) are permanently deleted
    - The `artifacts_deleted` field is set to `true`
    - Artifact URLs will return `null` in subsequent API calls
    - Bot metadata remains accessible but all associated data is removed
    
    **Transcription Provider Deletion:** If `delete_transcription=true` is provided, the transcription data will also be deleted from the transcription provider. This requires the bot to have transcription enabled and a transcription provider configured. If the bot uses BYOK transcription, you must have access to the transcription provider API key.
    
    **Irreversible Operation:** Once data is deleted, it cannot be recovered. Make sure you have downloaded or backed up any data you need before calling this endpoint.
    
    **Status Requirements:** The bot must be in `completed` or `failed` status. Bots that are still in progress (queued, joining, in_call_recording, transcribing) cannot have their data deleted. If the bot is in an invalid state, the request will fail with a 409 Conflict status.
    
    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/delete-data","method":"delete"}]} />


---

## Delete scheduled bot

### Source: ./content/docs/api-v2/reference/bots/deleteScheduledBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Cancel and delete a scheduled bot. The behavior depends on where the bot is in its lifecycle when you call this:

    - **Not yet launched** — the schedule is cancelled and the bot never starts.
    - **Launched but not yet in the meeting** — the bot exits before joining, with an `EXITING_MEETING_BEFORE_RECORD` error code. No meeting content is captured.
    - **Already in the meeting** — the bot leaves. Whatever it captured up to that point (audio, video, transcript, diarization) is still processed and delivered as usual.

    **Status Requirements:** The scheduled bot must not already be `cancelled`, `completed`, or `failed`. If the bot is in a terminal state, the request will fail with a 409 Conflict status.

    **Irreversible Operation:** Once a scheduled bot is cancelled, it cannot be recovered.

    **Token Impact:** Tokens are not reserved for scheduled bots, so cancelling before the bot joins a meeting has no impact on your token balance. If the bot had already started recording, tokens are consumed only for the recorded portion — you won't be charged for time after the cancellation.

    Returns 404 if the scheduled bot is not found, or 409 if the bot's status does not allow deletion.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled/{bot_id}","method":"delete"}]} />


---

## Get bot details

### Source: ./content/docs/api-v2/reference/bots/getBotDetails.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get comprehensive information about a specific bot.
    
    Returns detailed bot information including current status, configuration, meeting metadata, and presigned URLs for all artifacts (video, audio, transcription, diarization). Artifact URLs are valid for 4 hours from the time of request. Returns `null` for artifacts if the bot's data has been deleted.
    
    **Artifact URLs:** All artifact URLs (video, audio, transcription, diarization) are presigned URLs that expire after 4 hours. If the bot's data has been deleted (via the delete-data endpoint or data retention policy), these fields will be `null`. The `artifacts_deleted` field indicates whether the bot's data has been permanently removed.
    
    **Status Information:** The response includes the bot's current status (`status` field) and timestamps for key events (joined_at, exited_at, created_at). If the bot failed, the response includes `error_code` and `error_message` fields with details about what went wrong.
    
    **Meeting Metadata:** Includes meeting platform, meeting URL, participants list, speakers list, and meeting duration (if available). Some metadata may be `null` if the bot failed before joining or if the information is not available.
    
    **Transcription Information:** If transcription was enabled, the response includes transcription provider, transcription IDs (for BYOK providers), and URLs to raw and processed transcription files.
    
    Returns 404 if the bot is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}","method":"get"}]} />


---

## Get bot screenshots

### Source: ./content/docs/api-v2/reference/bots/getBotScreenshots.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve a paginated list of screenshot URLs captured during the meeting.
    
    Screenshots are taken periodically during the meeting and can be used to visualize meeting content. Each screenshot is a presigned URL valid for 4 hours.
    
    **Screenshot Availability:** 
    - Screenshots are only available for Google Meet and Microsoft Teams bots
    - Screenshots are only available for bots with `recording_mode` set to `speaker_view` or `gallery_view`
    - Audio-only recordings do not have screenshots
    - Screenshots are captured at regular intervals during the meeting
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The `limit` parameter controls how many screenshots are returned per page (default: 50, max: 100).
    
    **URL Expiration:** All screenshot URLs are presigned URLs that expire after 4 hours. If the bot's data has been deleted, this endpoint will return an empty list.
    
    Returns 404 if the bot is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/screenshots","method":"get"}]} />


---

## Get bot status

### Source: ./content/docs/api-v2/reference/bots/getBotStatus.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get the current status of a bot, including the latest status code, transcription status, and timestamp.
    
    Useful for polling bot state without fetching the full bot details. Returns lightweight status information including the current status code, transcription status, and when the status was last updated (`updated_at`).
    
    **Response Fields:**
    - `bot_id`: The UUID of the bot
    - `status`: The current bot status (queued, joining, in_call_recording, retrying, transcribing, completed, failed)
    - `transcription_status`: The current transcription status (not-applicable, not-started, queued, processing, done, error)
    - `updated_at`: ISO 8601 timestamp when the status was last updated
    
    **Transcription Status:** The transcription status is fetched in real-time from the transcription provider if transcription is enabled. This allows you to track transcription progress separately from the bot's overall status.
    
    **Polling Considerations:** 
    - **Not Recommended for Active Monitoring:** Due to the nature of meetings running for extended periods (often hours), frequent polling is not recommended. Instead, use `callback_config` when creating bots or configure webhooks at the account level to receive real-time status updates.
    - **Reconciliation Use Case:** This endpoint is better suited for reconciliation purposes (e.g., checking bot status after a webhook delivery failure or verifying final state).
    - **If Polling is Necessary:** If you must poll, use a judicious interval (e.g., every 5-10 minutes) and implement exponential backoff to avoid rate limits. Consider the meeting duration when determining polling frequency.
    
    Returns 404 if the bot is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/status","method":"get"}]} />


---

## Get scheduled bot details

### Source: ./content/docs/api-v2/reference/bots/getScheduledBotDetails.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve detailed information about a specific scheduled bot.
    
    Returns the scheduled bot's configuration, scheduled join time, current status, and associated bot instance (if the bot has already joined). Includes all the same configuration options as immediate bot creation.
    
    **Status Information:** The response includes the scheduled bot's current status (`scheduled`, `completed`, or `failed`) and when the status was last updated. If the bot has joined, the response includes a link to the actual bot instance.
    
    **Scheduled Join Time:** The `join_at` field contains the ISO 8601 timestamp when the bot is scheduled to join the meeting.
    
    **Bot Instance:** If the scheduled bot has transitioned to `completed` status, the bot instance has been created and is queued to join. You can use the `bot_id` (which will be reused as the bot's UUID when it joins) to query the bot's status and retrieve meeting data once it has joined.
    
    **Updates and Deletions:** If the bot is in `scheduled` status and the join time is at least 4 minutes in the future, you can update or delete the scheduled bot. This ensures the bot can be modified before it starts processing.
    
    Returns 404 if the scheduled bot is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled/{bot_id}","method":"get"}]} />


---

## Bots

Create, list, and manage meeting bots and scheduled bots.

### Source: ./content/docs/api-v2/reference/bots/index.mdx


Endpoints for sending bots into meetings, controlling recordings, and managing scheduled bots.


---

## Leave meeting

### Source: ./content/docs/api-v2/reference/bots/leaveBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Instruct a bot to leave the meeting immediately.

    The bot will stop recording and processing, then exit the meeting. Works for bots in any active state: `queued`, `joining_call`, `in_waiting_room`, `in_call_not_recording`, `in_call_recording`, `recording_paused`, or `recording_resumed`. Also works for scheduled bots that haven't spawned yet — the scheduled bot will be cancelled atomically. The bot will send a final webhook event when it leaves.

    **Status Requirements:** The bot must be in an active (non-terminal) state. Bots that have already `completed` or `failed` cannot be left via this endpoint. If the bot is in an invalid state, the request will fail with a 409 Conflict status.

    **Pre-Recording Stops:** If the bot hasn't started recording yet (e.g., still `queued` or in the waiting room), it will exit with an `EXITING_MEETING_BEFORE_RECORD` error code. No tokens are consumed for pre-recording stops.

    **Token Consumption:** When a bot that was recording is manually left, tokens are consumed based on the duration from when recording started to when the bot left. The bot will transition to `completed` status and send a completion webhook.
    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/leave","method":"post"}]} />


---

## List bots

### Source: ./content/docs/api-v2/reference/bots/listBots.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

List all bots for your team with pagination support.
    
    Filter by status (queued, joining, in_call_recording, retrying, transcribing, completed, failed), meeting platform (zoom, meet, teams), and date range. Results are ordered by creation date (newest first). Use cursor-based pagination for efficient navigation through large result sets.
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The response includes a `next_cursor` if more results are available. The `limit` parameter controls how many results are returned per page (default: 50, max: 250).
    
    **Filtering:** 
    - `status`: Filter by bot status (comma-separated for multiple statuses)
    - `platform`: Filter by meeting platform (zoom, meet, teams)
    - `created_after`: ISO 8601 timestamp - only return bots created after this time
    - `created_before`: ISO 8601 timestamp - only return bots created before this time
    
    **Date Range:** The `created_after` and `created_before` filters use ISO 8601 timestamps. Results are limited to bots created within the last 90 days by default.
    
    Returns a paginated list of bots with metadata including bot ID, status, meeting platform, creation time, and basic configuration.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots","method":"get"}]} />


---

## List scheduled bots

### Source: ./content/docs/api-v2/reference/bots/listScheduledBots.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve a paginated list of scheduled bots.
    
    Supports filtering by status (`scheduled`, `completed`, `failed`) and date range. Results are ordered by scheduled join time (earliest first). Use cursor-based pagination for efficient navigation.
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The `limit` parameter controls how many results are returned per page (default: 20, max: 100).
    
    **Filtering:**
    - `status`: Filter by scheduled bot status (comma-separated for multiple statuses)
    - `scheduled_after`: ISO 8601 timestamp - only return bots scheduled to join after this time
    - `scheduled_before`: ISO 8601 timestamp - only return bots scheduled to join before this time
    - `bot_id`, `bot_name`, `meeting_url`: case-insensitive partial match
    - `meeting_platform`: comma-separated list of `zoom`, `meet`, `teams`
    - `extra`: filter by values in the `extra` JSON payload using `key:value` syntax (comma-separated for multiple conditions, e.g. `extra=customer_id:12345,project:sales`). Values match exactly (case-sensitive); scheduled bots without the key are excluded.

    **Status Values:**
    - `scheduled`: Bot is scheduled but has not yet joined
    - `completed`: Bot instance was created and queued to join (bot may still be joining)
    - `failed`: Bot failed to join (token issues, daily cap, etc.)
    
    Returns a paginated list of scheduled bots with metadata including bot ID, scheduled join time, status, and basic configuration.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled","method":"get"}]} />


---

## Pause recording

### Source: ./content/docs/api-v2/reference/bots/pauseBotRecording.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Pause the bot's recording during a meeting.

    The bot stays in the meeting, but the paused portion is excluded from the final recording, transcript, and diarization. If you have streaming output enabled, the stream is paused too and no audio is forwarded until you resume.

    **Status Requirements:** The bot must be actively recording (`in_call_recording`, or `recording_resumed` if it was previously paused). Bots that are already paused, still joining, or have finished will fail with a 409 Conflict.

    **Chat Message:** Optionally include `chat_message` in the body to post a message in the meeting chat when pausing — e.g., "Recording has been paused".

    **Pairing:** Use `POST /bots/{bot_id}/resume-recording` to continue. You can pause and resume as many times as needed within a single meeting.

    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/pause-recording","method":"post"}]} />


---

## Resend final webhook

### Source: ./content/docs/api-v2/reference/bots/resendFinalWebhook.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Resend the final webhook (completed or failed) for a bot.
    
    Useful if the webhook delivery failed or you need to reprocess the webhook event. The webhook will be sent to all configured webhook endpoints for your account.
    
    **Webhook Delivery:** The webhook will be sent to all configured webhook endpoints for your account. The webhook payload will be identical to the original final webhook (either `bot.completed` or `bot.failed` event).
    
    **Status Requirements:** The bot must be in `completed` or `failed` status. Bots that are still in progress cannot have their final webhook resent. If the bot is in an invalid state, the request will fail with a 409 Conflict status.
    
    **Use Cases:** 
    - Webhook delivery failed due to network issues
    - Webhook endpoint was temporarily unavailable
    - Need to reprocess a webhook event
    - Testing webhook integration
    
    **Idempotency:** This operation is idempotent. You can call it multiple times, and it will resend the webhook each time. There is no limit on how many times you can resend a webhook.
    
    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/resend-webhook","method":"post"}]} />


---

## Resume recording

### Source: ./content/docs/api-v2/reference/bots/resumeBotRecording.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Resume a bot's recording after it was paused.

    Meeting content from this point onward is captured again and included in the final recording, transcript, and diarization. If you have streaming output enabled, audio resumes flowing. Timestamps in the final artifacts are continuous across the pause — the paused gap is collapsed, not represented as silence.

    **Status Requirements:** The bot must be in `recording_paused` status. Bots that are already recording, still joining, or have finished will fail with a 409 Conflict.

    **Chat Message:** Optionally include `chat_message` in the body to post a message in the meeting chat when resuming — e.g., "Recording has resumed".

    **Pairing:** Follows a prior `POST /bots/{bot_id}/pause-recording`. You can pause and resume multiple times within a single meeting.

    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/resume-recording","method":"post"}]} />


---

## Retranscribe bot

### Source: ./content/docs/api-v2/reference/bots/retranscribeBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retry transcription for a bot that has audio recordings. Optionally override the transcription provider.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/retranscribe","method":"post"}]} />


---

## Retry callback

### Source: ./content/docs/api-v2/reference/bots/retryCallback.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retry sending the transcription callback for a bot.
    
    You can override the callback configuration (URL, method, secret) if needed. Only works for bots that have completed or failed. The callback will be sent to the provided URL (or the bot's original callback URL if not overridden).
    
    **Callback Configuration:** You can override the callback URL, HTTP method (POST or PUT), and secret in the request body. If not provided, the bot's original callback configuration will be used. The secret will be included in the `x-mb-secret` header for validation.
    
    **Status Requirements:** The bot must be in `completed` or `failed` status and must have had transcription enabled. Bots without transcription or bots that are still in progress cannot have their callback retried. If the bot is in an invalid state, the request will fail with a 409 Conflict status.
    
    **Callback Payload:** The callback payload will be identical to the original callback (either `bot.completed` or `bot.failed` event with transcription data). The payload format matches the webhook format.
    
    **Use Cases:**
    - Callback delivery failed due to network issues
    - Callback endpoint was temporarily unavailable
    - Need to send callback to a different endpoint
    - Testing callback integration
    
    **Idempotency:** This operation is idempotent. You can call it multiple times with the same or different configurations.
    
    Returns 404 if the bot is not found, or 409 if the bot's status does not allow this operation or if no callback was configured.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/retry-callback","method":"post"}]} />


---

## Send chat message

### Source: ./content/docs/api-v2/reference/bots/sendChatMessage.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Send a chat message to the meeting through the bot.

    The message will be sent as the bot in the meeting's chat. The bot must be actively in the meeting to send messages. Messages are limited to 4096 characters and cannot be empty or whitespace-only.

    **Status Requirements:** The bot must be in one of the following statuses: `in_call_not_recording`, `in_call_recording`, `recording_paused`, or `recording_resumed`. If the bot is in any other state (e.g., `queued`, `joining_call`, `in_waiting_room`, `completed`, `failed`), the request will fail with a 409 Conflict error (`FST_ERR_BOT_STATUS`).

    **Chat Disabled:** Some meetings have chat disabled by the host or meeting policy. If the bot attempts to send a message in a meeting where chat is not available, the request will fail with a 422 Unprocessable Entity error (`FST_ERR_CHAT_DISABLED`). This is determined at runtime by the meeting platform and cannot be known in advance. Chat disabled detection works for Zoom and Microsoft Teams meetings. For Google Meet, message delivery is best-effort — the bot may report success even if the host has restricted chat permissions for external participants.

    **Message Delivery:** The message is forwarded to the bot process which sends it through the meeting platform's chat API (Google Meet, Microsoft Teams, or Zoom). Delivery is best-effort — if the bot process is unreachable or the platform rejects the message, the request will fail with a 500 Internal Server Error (`FST_ERR_SEND_CHAT_MESSAGE_FAILED`).

    **Message Persistence:** Successfully sent messages are included in the `chat_messages` artifact alongside received messages when the bot completes. Bot-sent messages have `sender_id: null` and the bot's display name as `sender_name`.

    Returns 404 if the bot is not found, 409 if the bot's status does not allow this operation, or 422 if chat is disabled in the meeting.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/send-chat-message","method":"post"}]} />


---

## Update bot configuration

### Source: ./content/docs/api-v2/reference/bots/updateBotConfig.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update bot configuration (currently only supports updating the extra parameter).
    
    Allows updating the `extra` metadata even while the bot is running. The updated extra will be reflected in subsequent webhooks and API responses. This is useful when your system evolves and you need to attach additional tracking information to a bot after it has started.
    
    **Merge Behavior:** The `extra` parameter performs a shallow merge with the existing extra object:
    - New keys are added to the existing extra object
    - Existing keys are overwritten with new values
    - Keys not included in the update request remain unchanged
    - Pass `null` to clear all extra data
    
    **Example Merge:**
    - Current extra: `{ "customer_id": "123", "session_id": "abc" }`
    - Update with: `{ "session_id": "xyz", "order_id": "456" }`
    - Result: `{ "customer_id": "123", "session_id": "xyz", "order_id": "456" }`
    
    **Webhook Behavior:** After updating extra, all future webhooks (including status updates) will use the new value from the database. The updated extra is fetched in real-time for each webhook, ensuring consistency.
    
    **Works for Any Bot Status:** You can update extra for bots in any status (queued, recording, completed, failed). This allows you to add correlation metadata even after a bot has finished.
    
    **Use Cases:**
    - Add tracking IDs after bot creation
    - Update correlation metadata when your system state changes
    - Fix incorrect tracking information
    - Add additional context for completed bots
    
    Returns 404 if the bot is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/{bot_id}/update-config","method":"patch"}]} />


---

## Update scheduled bot

### Source: ./content/docs/api-v2/reference/bots/updateScheduledBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update a scheduled bot's configuration or scheduled join time.
    
    The bot must be in `scheduled` status and the join time must be at least 4 minutes in the future. This ensures the bot can be updated before it starts processing.
    
    **Updateable Fields:** You can update any configuration field (bot name, image, recording mode, transcription settings, etc.) and the scheduled join time (`join_at`). All fields are optional - only provided fields will be updated.
    
    **Join Time Requirements:** 
    - The new `join_at` time must be in the future
    - The bot must be in `scheduled` status
    - The join time must be at least 4 minutes in the future (lock window)
    - If the join time is too close, the request will fail with 409 Conflict
    
    **Status Requirements:** The bot must be in `scheduled` status. Bots that have already joined (`completed`) or failed (`failed`) cannot be updated. If the bot is in an invalid state, the request will fail with a 409 Conflict status.
    
    **Validation:** All updated fields are validated using the same rules as bot creation. Invalid configurations will result in a 400 Bad Request error.
    
    Returns 404 if the scheduled bot is not found, or 409 if the bot's status does not allow update or the join time is too close.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/bots/scheduled/{bot_id}","method":"patch"}]} />


---

## Schedule bot for calendar event

### Source: ./content/docs/api-v2/reference/calendars/createCalendarBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Schedule a bot to automatically join a calendar event.
    
    You can schedule for all occurrences of a recurring event or specific event instances. The bot will use the meeting URL from the event. Returns partial success if some events fail to schedule (e.g., if a bot is already scheduled or if the event doesn't have a meeting URL).
    
    **Scheduling Options:**
    - `series_id`: Schedule for all occurrences of a recurring series
    - `event_id`: Schedule for a specific event instance
    - `all_occurrences`: Schedule for all future occurrences (for recurring events)
    
    **Meeting URL Requirement:** The event must have a meeting URL. If the event doesn't have a meeting URL, the scheduling will fail for that event. The meeting platform is automatically detected from the URL.
    
    **Bot Configuration:** You can provide bot configuration (name, image, recording mode, transcription settings, etc.) that will be used for all scheduled bots. The configuration applies to all events you're scheduling for.
    
    **Partial Success:** If you're scheduling for multiple events (e.g., all occurrences of a series), some events may fail to schedule (e.g., if a bot is already scheduled). The response includes information about which events succeeded and which failed.
    
    **Token Reservation:** Tokens are NOT reserved at scheduling time. Token availability and daily bot cap are checked when each bot actually joins the meeting. If tokens are insufficient or the daily cap is reached at join time, the bot will fail with an appropriate error.
    
    **Status:** The calendar bot schedule starts in `scheduled` status and transitions to `completed` when the bot instance is created and queued to join. If the bot fails to join, it transitions to `failed` status.
    
    Returns 201 with scheduling results. Returns 404 if the event series or event is not found.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/bots","method":"post"}]} />


---

## Create calendar connection

### Source: ./content/docs/api-v2/reference/calendars/createCalendarConnection.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Connect a Google or Microsoft calendar to your account.
    
    The connection will automatically sync events and create push subscriptions for real-time updates. You must provide your own OAuth credentials (client ID, secret, refresh token). Once connected, the calendar will be synced immediately, and webhook subscriptions will be created for real-time event updates.
    
    **OAuth Credentials:** You must provide valid OAuth credentials for the calendar provider. The endpoint will validate the credentials by attempting to refresh the access token. If the refresh token is invalid or expired, the request will fail with 401 Unauthorized.
    
    **Initial Sync:** After creating the connection, an initial sync is performed automatically. This fetches all events from the calendar provider. The sync may take a few minutes for calendars with many events.
    
    **Push Subscriptions:** A push subscription is created automatically for real-time event updates. The subscription will send webhooks when events are created, updated, or cancelled.
    
    **Calendar Limits:** There may be limits on the number of calendar connections per team. If the limit is exceeded, the request will fail with 429 Status Code.
    
    **Duplicate Connections:** If a connection already exists for the same calendar ID and team, the request will fail with 409 Conflict. You can update an existing connection using the PATCH endpoint instead.
    
    Returns 201 with the newly created calendar connection. Returns 401 if OAuth token refresh failed, 429 if the calendar connection limit is exceeded, or 409 if the connection already exists.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars","method":"post"}]} />


---

## Cancel calendar bot

### Source: ./content/docs/api-v2/reference/calendars/deleteCalendarBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Cancel one or more scheduled calendar bots. You can target a single event or all occurrences in a series using `series_id`, `all_occurrences`, and `event_id` in the request body. The behavior for each targeted bot depends on where it is in its lifecycle:

    - **Not yet launched** — the schedule is cancelled and the bot never starts.
    - **Launched but not yet in the meeting** — the bot exits before joining, with an `EXITING_MEETING_BEFORE_RECORD` error code.
    - **Already in the meeting** — the bot leaves. Whatever it captured up to that point is still processed and delivered as usual. This case applies to single-event deletes and to series deletes for recent occurrences; see "Series deletes" below.

    **Cancellation Targets:**
    - `event_id`: Cancel bot for a specific event instance
    - `series_id`: Cancel bots for all occurrences of a series
    - `all_occurrences`: Cancel all future occurrences (for recurring events)

    **Series deletes:** When `all_occurrences` is true, occurrences whose scheduled time is already well in the past are silently skipped — their bots would have long since finished. Recent and future occurrences are cancelled normally. For single-event deletes (`event_id`, no `all_occurrences`), no time filter is applied — whatever state the bot is in, the stop request is delivered.

    **Partial Cancellation:** If cancelling multiple bots (e.g., all occurrences of a series), some bots may fail to cancel. The response includes which bots were cancelled and which failed.

    **Irreversible Operation:** Once a calendar bot is cancelled, it cannot be recovered.

    **Token Impact:** Tokens are not reserved for calendar bots, so cancelling before a bot joins a meeting has no impact on your token balance. If a bot had already started recording, tokens are consumed only for the recorded portion — you won't be charged for time after the cancellation.

    Returns 200 with cancellation results. Returns 404 if the event or calendar bot schedule is not found.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/bots","method":"delete"}]} />


---

## Delete calendar connection

### Source: ./content/docs/api-v2/reference/calendars/deleteCalendarConnection.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Disconnect and delete a calendar connection.
    
    This will stop syncing events and remove all associated calendar data (events, event instances, series). The push subscription will be cancelled automatically. This operation is irreversible.
    
    **Data Deletion:** All calendar data associated with this connection will be deleted:
    - Event series and instances
    - Calendar bot schedules
    - Sync history
    
    **Subscription Cancellation:** The push subscription is cancelled automatically when the connection is deleted. You will no longer receive webhooks for this calendar.
    
    **Irreversible Operation:** Once a calendar connection is deleted, it cannot be recovered. All associated data is permanently removed. If you need to reconnect the calendar, you must create a new connection.
    
    **Bot Schedules:** If there are active calendar bot schedules for events in this calendar, they will be cancelled when the connection is deleted. Bots that have already joined meetings will continue to function normally.
    
    Returns 200 with confirmation of deletion. Returns 404 if the calendar connection is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}","method":"delete"}]} />


---

## Get calendar connection details

### Source: ./content/docs/api-v2/reference/calendars/getCalendarDetails.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve detailed information about a specific calendar connection.
    
    Returns the calendar connection's configuration, sync status, subscription status, and last sync time. Includes information about the OAuth credentials (without exposing sensitive data) and the calendar's metadata.
    
    **Sync Status:** The response includes the last sync time and whether the connection is actively syncing. If the connection has errors, the error information is included.
    
    **Subscription Status:** Includes information about the push subscription, including when it was created and when it expires. Subscriptions expire after a certain period and need to be renewed using the resubscribe endpoint.
    
    **Calendar Metadata:** Includes the calendar's ID, name, platform, and account email. This information is fetched from the calendar provider during the initial sync.
    
    Returns 404 if the calendar connection is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}","method":"get"}]} />


---

## Get event details

### Source: ./content/docs/api-v2/reference/calendars/getEventDetails.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve detailed information about a specific calendar event.
    
    Returns comprehensive event information including attendees, meeting URL, meeting platform, status, and whether a bot is scheduled. Returns deleted events as well (use the `include_deleted` parameter or check the `deleted_at` field).
    
    **Event Details:** Includes all event metadata:
    - Title, description, location
    - Start and end times (ISO 8601 timestamps)
    - Status (confirmed, cancelled, tentative)
    - Attendees list
    - Meeting URL (if available)
    - Meeting platform (if detected from URL)
    - Whether it's an all-day event
    - Whether it's an exception to a recurring series
    
    **Bot Scheduling:** The `bot_scheduled` field indicates whether a calendar bot schedule exists for this event. If the event is part of a recurring series, the `series_bot_scheduled` field indicates whether a bot is scheduled for all occurrences.
    
    **Deleted Events:** Deleted events are included in the response. Check the `deleted_at` field to determine if an event has been deleted. Deleted events may still have associated bot schedules if they were scheduled before deletion.
    
    Returns 404 if the event is not found or does not belong to the specified calendar.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/events/{event_id}","method":"get"}]} />


---

## Calendars

Connect calendars, manage events, and schedule calendar bots.

### Source: ./content/docs/api-v2/reference/calendars/index.mdx


Endpoints for calendar connections, event listing, and per-event bot scheduling.


---

## List calendar connections

### Source: ./content/docs/api-v2/reference/calendars/listCalendars.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve a paginated list of calendar connections.
    
    Supports filtering by calendar platform (google, microsoft) and connection status (active, error, revoked, permission_denied). Results are ordered by creation date (newest first). Use cursor-based pagination for efficient navigation.
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The `limit` parameter controls how many results are returned per page (default: 50, max: 250).
    
    **Filtering:**
    - `platform`: Filter by calendar platform (google, microsoft)
    - `status`: Filter by connection status (active, error, revoked, permission_denied)
    
    **Connection Status:**
    - `active`: Connection is working and syncing events
    - `error`: Connection has errors (OAuth token refresh failed, etc.)
    - `revoked`: OAuth access was revoked by the user
    - `permission_denied`: Insufficient permissions for the OAuth scopes
    
    Returns a paginated list of calendar connections with metadata including calendar ID, platform, account email, status, and last sync time.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars","method":"get"}]} />


---

## List event series

### Source: ./content/docs/api-v2/reference/calendars/listEventSeries.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve a paginated list of event series (both one-off and recurring events).
    
    Each series includes its associated event instances. Supports filtering by event type (one_off, recurring) and whether series are deleted. Use cursor-based pagination for efficient navigation.
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The `limit` parameter controls how many results are returned per page (default: 50, max: 250).
    
    **Event Types:**
    - `one_off`: Single events (not part of a recurring series)
    - `recurring`: Events that are part of a recurring series
    
    **Series Information:** Each series includes its series ID, event type, whether a bot is scheduled for all occurrences (`series_bot_scheduled`), and an array of event instances. For one-off events, the instances array contains a single instance. For recurring events, it contains all instances that have been synced.
    
    **Filtering:**
    - `event_type`: Filter by event type (one_off, recurring)
    - `include_deleted`: Include deleted series in results (default: false)
    
    **Bot Scheduling:** The `series_bot_scheduled` field indicates whether a calendar bot schedule exists for all occurrences of this series. Individual instances may have different bot scheduling status.
    
    Returns a paginated list of event series with their instances.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/series","method":"get"}]} />


---

## List calendar events

### Source: ./content/docs/api-v2/reference/calendars/listEvents.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Retrieve a paginated list of calendar events.
    
    Supports filtering by date range, status (confirmed, cancelled, tentative), and whether events are deleted. Results include whether a bot is scheduled for each event. Use cursor-based pagination for efficient navigation.
    
    **Pagination:** Uses cursor-based pagination. Provide a `cursor` query parameter to fetch the next page. The `limit` parameter controls how many results are returned per page (default: 50, max: 250).
    
    **Filtering:**
    - `start_after`: ISO 8601 timestamp - only return events starting after this time
    - `start_before`: ISO 8601 timestamp - only return events starting before this time
    - `status`: Filter by event status (confirmed, cancelled, tentative)
    - `include_deleted`: Include deleted events in results (default: false)
    
    **Event Information:** Each event includes its ID, title, start/end times, status, meeting URL (if available), meeting platform (if detected), and whether a bot is scheduled for the event.
    
    **Bot Scheduling:** The `bot_scheduled` field indicates whether a calendar bot schedule exists for this event. This does not mean the bot has joined - it means a bot is scheduled to join when the event starts.
    
    Returns a paginated list of calendar events with metadata.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/events","method":"get"}]} />


---

## List raw calendars (preview before creating connection)

### Source: ./content/docs/api-v2/reference/calendars/listRawCalendars.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Preview available calendars from a Google or Microsoft account before creating a connection.
    
    Requires OAuth credentials (client ID, client secret, refresh token) to authenticate and list calendars. This endpoint does not create a connection - it only lists the calendars that are available for the given OAuth credentials. Useful for allowing users to select which calendars to sync.
    
    **OAuth Credentials:** You must provide valid OAuth credentials for the calendar provider. The endpoint will use the refresh token to obtain an access token and list calendars. If the refresh token is invalid or expired, the request will fail with 401 Unauthorized.
    
    **Calendar Information:** Returns a list of calendars with their IDs, names, descriptions, and whether they are primary calendars. Calendar IDs differ between providers (Google uses email-like IDs, Microsoft uses GUIDs).
    
    **Use Case:** This endpoint is typically called before creating a calendar connection to show users which calendars are available. Users can then select which calendars they want to sync.
    
    Returns 401 if OAuth token refresh failed, or 403 if a Microsoft account license is required.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/list-raw","method":"post"}]} />


---

## Resubscribe to calendar webhooks

### Source: ./content/docs/api-v2/reference/calendars/resubscribeCalendar.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Renew or recreate the push subscription for a calendar connection.
    
    Useful when subscriptions expire or need to be refreshed. A new subscription will be created and the old one will be cancelled. Subscriptions expire after a certain period (3 days for Microsoft, longer for Google) and need to be renewed periodically.
    
    **Subscription Renewal:** The endpoint creates a new push subscription with the calendar provider. The old subscription is cancelled to prevent duplicate webhooks. The new subscription will send webhooks for all calendar events (created, updated, cancelled).
    
    **Subscription Expiration:** Subscriptions expire automatically after a certain period:
    - Microsoft: 3 days maximum
    - Google: Longer period (varies)
    
    When a subscription expires, you will stop receiving webhook notifications. Use this endpoint to renew the subscription before it expires.
    
    **Use Cases:**
    - Subscription is about to expire
    - Subscription has expired and webhooks stopped working
    - Need to refresh subscription for troubleshooting
    
    **Response:** The response includes information about the new subscription, including when it was created and when it expires.
    
    Returns 200 with subscription information. Returns 401 if OAuth token refresh failed, 403 if permission is denied, or 404 if the calendar connection is not found.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/resubscribe","method":"post"}]} />


---

## Sync calendar events

### Source: ./content/docs/api-v2/reference/calendars/syncCalendar.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Manually trigger a sync of calendar events.
    
    This will fetch all events from the calendar provider and update the calendar data. Events are normally synced automatically via push subscriptions, but you can use this endpoint to force a sync (e.g., after fixing connection errors or when you need immediate updates).
    
    **Sync Process:** The sync process fetches all events from the calendar provider. New events are added, updated events are modified, and cancelled events are marked as deleted. The sync may take a few minutes for calendars with many events.
    
    **Incremental vs Full Sync:** The endpoint performs a full sync, fetching all events from the calendar. Incremental syncs happen automatically via push subscriptions when events are created, updated, or cancelled.
    
    **Use Cases:**
    - Force a sync after fixing connection errors
    - Get immediate updates without waiting for push notifications
    - Recover from missed push notifications
    - Initial sync after creating a connection (though this happens automatically)
    
    **Response:** The response includes information about the sync operation, including how many events were synced. The actual event data is available via the list events endpoint.
    
    Returns 200 with sync results. Returns 401 if OAuth token refresh failed, or 404 if the calendar connection is not found.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/sync","method":"post"}]} />


---

## Update calendar bot

### Source: ./content/docs/api-v2/reference/calendars/updateCalendarBot.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update one or more calendar bots for a calendar.
    
    You can target a single event or all occurrences in a series using `series_id`, `all_occurrences`, and `event_id` in the request body. The bot must be in `scheduled` status and the join time must be at least 4 minutes in the future.
    
    **Update Targets:**
    - `event_id`: Update bot for a specific event instance
    - `series_id`: Update bots for all occurrences of a series
    - `all_occurrences`: Update all future occurrences (for recurring events)
    
    **Updateable Fields:** You can update any bot configuration field (bot name, image, recording mode, transcription settings, etc.). All fields are optional - only provided fields will be updated.
    
    **Status Requirements:** The bot must be in `scheduled` status. Bots that have already joined (`completed`) or failed (`failed`) cannot be updated. If the bot is in an invalid state, the request will fail with a 409 Conflict status.
    
    **Join Time Requirements:** The join time must be at least 4 minutes in the future. If the join time is too close, the request will fail with 409 Conflict. This ensures the bot can be updated before it starts processing.
    
    **Partial Updates:** If updating multiple bots (e.g., all occurrences of a series), some bots may fail to update (e.g., if they're not in `scheduled` status). The response includes information about which bots were updated and which failed.
    
    Returns 200 with update results. Returns 404 if the event or calendar bot schedule is not found, or 409 if the bot's status does not allow update.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}/bots","method":"patch"}]} />


---

## Update calendar connection

### Source: ./content/docs/api-v2/reference/calendars/updateCalendarConnection.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update a calendar connection with new OAuth credentials.
    
    Useful when refresh tokens expire or credentials need to be rotated. The connection will be validated and a new push subscription will be created. The old subscription will be cancelled automatically.
    
    **OAuth Credentials:** You can update the client ID, client secret, and refresh token. All fields are optional - only provided fields will be updated. The endpoint will validate the new credentials by attempting to refresh the access token.
    
    **Validation:** After updating credentials, the connection is validated by attempting to refresh the access token. If the refresh fails, the connection status is updated to `error` and the request may fail with 401 Unauthorized.
    
    **Subscription Renewal:** A new push subscription is created automatically after updating credentials. The old subscription is cancelled to prevent duplicate webhooks.
    
    **Use Cases:**
    - Refresh token expired and needs to be renewed
    - OAuth credentials rotated for security
    - Fixing connection errors by updating credentials
    
    Returns 200 with the updated calendar connection. Returns 401 if OAuth token refresh failed, 403 if permission is denied, or 404 if the calendar connection is not found.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/calendars/{calendar_id}","method":"patch"}]} />


---

## Completed

Completed payload structure

### Source: ./content/docs/api-v2/reference/callbacks/callbackcompleted.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`audio`** (string (uri) | null) **Required**
      Signed URL to download the audio recording. Valid for 4 hours. Null if audio recording is not available or has been deleted

    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that completed

    - **`data_deleted`** (boolean) **Required**
      Whether the bot's data (artifacts, recordings) has been deleted. True if data has been permanently removed

    - **`diarization`** (string (uri) | null) **Required**
      Signed URL to download the speaker diarization data. Valid for 4 hours. Null if diarization is not available or has been deleted

    - **`duration_seconds`** (integer | null) **Required**

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`exited_at`** (string (date-time) | null) **Required**
      ISO 8601 timestamp when the bot exited the meeting. Null if exit time is not available

    - **`joined_at`** (string (date-time) | null) **Required**
      ISO 8601 timestamp when the bot joined the meeting. Null if join time is not available

    - **`participants`** (object[]) **Required**
      List of participants who joined the meeting with their names and metadata. Empty array if participant information is not available

    - **`raw_transcription`** (string (uri) | null) **Required**
      Signed URL to download the raw transcription file. Valid for 4 hours. Null if raw transcription is not available or has been deleted

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent

    - **`speakers`** (object[]) **Required**
      List of speakers detected in the meeting with their names and metadata. Empty array if speaker information is not available

    - **`transcription`** (string (uri) | null) **Required**
      Signed URL to download the processed transcription file. Valid for 4 hours. Null if transcription is not available or has been deleted

    - **`transcription_ids`** (string[] | null) **Required**
      Array of transcription job IDs from the transcription provider. Null if transcription was not enabled or if IDs are not available

    - **`transcription_provider`** (string | null) **Required**
      The transcription provider used (e.g., 'gladia', 'deepgram', 'assemblyai'). Null if transcription was not enabled or if provider information is not available

    - **`video`** (string (uri) | null) **Required**
      Signed URL to download the video recording. Valid for 4 hours. Null if video recording is not available or has been deleted


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "audio": null,
    "bot_id": "examplebot_id",
    "data_deleted": true,
    "diarization": null,
    "duration_seconds": null,
    "event_id": null,
    "exited_at": null,
    "joined_at": null,
    "participants": [],
    "raw_transcription": null,
    "sent_at": "examplesent_at",
    "speakers": [],
    "transcription": null,
    "transcription_ids": [],
    "transcription_provider": null,
    "video": null
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Failed

Failed payload structure

### Source: ./content/docs/api-v2/reference/callbacks/callbackfailed.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that failed

    - **`error_code`** (string) **Required**
      Machine-readable error code for programmatic handling. Common codes include 'MEETING_NOT_FOUND', 'MEETING_ENDED', 'BOT_CRASHED', etc.

    - **`error_message`** (string) **Required**
      Human-readable error message describing why the bot failed

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "bot_id": "examplebot_id",
    "error_code": "exampleerror_code",
    "error_message": "exampleerror_message",
    "event_id": null,
    "sent_at": "examplesent_at"
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Callback Payloads

Reference documentation for all callback payload structures

### Source: ./content/docs/api-v2/reference/callbacks/index.mdx


This section contains reference documentation for all callback payload structures sent by Meeting BaaS v2.

## Callbacks

- [Callback Completed](/docs/api-v2/reference/callbacks/callbackcompleted)
- [Callback Failed](/docs/api-v2/reference/callbacks/callbackfailed)


---

## API Reference

Complete API reference for Meeting BaaS v2

### Source: ./content/docs/api-v2/reference/index.mdx


The API reference is automatically generated from the OpenAPI specification. All endpoints are organized by tag (Bots, Calendars, etc.).

## Webhook & Callback Payloads

Reference documentation for all webhook and callback payload structures is available in the [Webhooks & Callbacks](./webhooks) section.



---

## Create a meet login

### Source: ./content/docs/api-v2/reference/meet-logins/createMeetLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create a meet login — a Google Workspace user identity attached to a parent meet workspace.

    Each login represents one Workspace user that bots can sign in as. Many logins can share one workspace; they all use the workspace's cert/key for SAML signing. Round-robin assignment picks the least-loaded active login when a bot is dispatched with `meet_config.email_group` (or `credential_id`) on `POST /v2/bots`.

    **Prerequisites:** Create a meet workspace first via `POST /v2/meet-workspaces`. Pass the returned `workspace_id` here.

    **Domain Validation:** The `email` must belong to the parent workspace's domain (or a subdomain). For example, if the workspace domain is `bots.acme.com`, valid emails include `bot1@bots.acme.com` or `bot2@dev.bots.acme.com`, but not `bot1@acme.com`. The same rule applies to `email_group` if provided.

    **Email Group (optional but encouraged):** Set `email_group` to a Google Group address that contains the bot users as members. When you put this group address on a calendar invite, the assigned bot lands in Meet's verified queue and bypasses the waiting room. Logins sharing the same `email_group` form one round-robin pool.

    **Per-team Uniqueness on Email:** Each `email` may exist at most once per team. Attempting to register the same email twice returns 409.

    **Concurrency:** Each login supports up to 20 concurrent SSO sessions by default. When a login hits its capacity, the round-robin assigner skips it and tries the next one in the pool. If all logins in a pool are saturated, the bot creation fails with `MEET_LOGIN_UNAVAILABLE` (or falls back to anonymous, depending on your `fallback` setting).

    **Error Scenarios:**
    - `404 Not Found`: `workspace_id` is unknown or does not belong to your team.
    - `409 Conflict`: A login for this `email` already exists.
    - `422 Unprocessable Entity`: `email` or `email_group` domain does not match the parent workspace's domain.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins","method":"post"}]} />


---

## Delete a meet login

### Source: ./content/docs/api-v2/reference/meet-logins/deleteMeetLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Delete a meet login.

    **In-Use Guard:** If the login has any active SSO sessions in flight (`active_session_count > 0`), the request returns 409. Wait for the bots to finish or stop them first.

    **Bot Reference Handling:** Bots that previously used this login keep their reference in `assigned_meet_login_id` until the row is deleted, then the FK is set to `null` (no historical bot record is removed; just the link).

    Returns 404 if the login is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins/{credential_id}","method":"delete"}]} />


---

## Get a meet login

### Source: ./content/docs/api-v2/reference/meet-logins/getMeetLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get full details for a single meet login.

    Returns the same fields as the list endpoint, scoped to one login.

    Returns 404 if the login is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins/{credential_id}","method":"get"}]} />


---

## Get current login pool utilization

### Source: ./content/docs/api-v2/reference/meet-logins/getMeetLoginUtilization.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get current concurrency utilization for your team's meet login pool.

    Returns aggregate metrics across all your active logins:

    - `logins_total`: total number of logins for your team
    - `logins_active`: number with `state: "active"`
    - `logins_invalid`: number with `state: "invalid"`
    - `concurrent_sessions`: current sum of `active_session_count` across active logins (i.e., bots in flight using your auth pool)
    - `concurrent_capacity`: `logins_active × per-login-capacity` (defaults to 20 per login)
    - `utilization_pct`: `concurrent_sessions / concurrent_capacity` as a percentage
    - `by_email_group`: per-pool breakdown of the same metrics

    **Use this with alert rules.** Configure a `meet_login_utilization` threshold alert at e.g. 70% to get notified before saturation, and configure `meet_login_unavailable` operational alerts to know when bots have actually hit the ceiling.

    **Polling:** Cheap to call. Numbers reflect live counters — no caching.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins/utilization","method":"get"}]} />


---

## Meet Logins

Manage the Google Meet logins in a workspace login pool.

### Source: ./content/docs/api-v2/reference/meet-logins/index.mdx


Endpoints for the logins described in [Google Meet authenticated bots](/docs/api-v2/authenticated-bots/meet).


---

## List meet logins

### Source: ./content/docs/api-v2/reference/meet-logins/listMeetLogins.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

List all meet logins for your team across every workspace.

    Each row includes its parent `workspace_id` so you can correlate logins to their workspace without re-fetching. Sensitive fields (cert, key) live on the workspace, not the login, and are never returned through this endpoint.

    **State Field:** Logins can independently be `active` or `invalid`. A login flipping to `invalid` is rare in v1 — most SSO failures are workspace-scoped (cert mismatch) and disable the parent workspace instead. If a specific login is misbehaving (e.g., the Workspace user got suspended), you can manually delete and re-create it.

    **Filtering by workspace:** Not currently supported as a query param. Filter client-side using the `workspace_id` field on each row, or fetch the workspace and use `GET /v2/meet-workspaces/:id` for inventory.

    **Round-Robin Tracking:** `active_session_count` (current concurrent bots using this login) and `last_used_at` (last assignment timestamp) reflect the round-robin scheduler's view. Use these to sanity-check load distribution.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins","method":"get"}]} />


---

## Update a meet login

### Source: ./content/docs/api-v2/reference/meet-logins/updateMeetLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update a meet login — rename it, change its email_group, or re-enable it after auto-disable.

    **Rename:** pass only `name`.

    **Update email_group:** pass `email_group` to change the round-robin pool the login belongs to. Pass an empty string to clear it (the login becomes pool-less and is only assignable via explicit `credential_id`). The new `email_group` value must satisfy the same domain rule as create — its domain must match (or be a subdomain of) the parent workspace's domain.

    **Re-enable after auto-disable:** pass `state: "active"`. Only valid if the login is currently `invalid`. Clears `failure_data`, `last_error_message`, and `last_error_at`.

    `email` and `workspace_id` are immutable. To change either, delete the login and create a new one.

    **State Restrictions:** PATCH cannot set `state` to `invalid` — that's system-only.

    **Error Scenarios:**
    - `400 Bad Request`: Attempted to set `state` to a value other than `active`.
    - `404 Not Found`: Login not found or does not belong to your team.
    - `422 Unprocessable Entity`: `email_group` domain does not match the parent workspace's domain.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-logins/{credential_id}","method":"patch"}]} />


---

## Create a meet workspace

### Source: ./content/docs/api-v2/reference/meet-workspaces/createMeetWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create a meet workspace — the parent resource that holds your SAML cert + private key for one Google Workspace's SSO config.

    A meet workspace represents one Google Workspace whose Legacy SSO profile points at our `/v2/meet-sso/*` endpoints. The cert and key on the workspace are shared by every `meet_login` (Workspace user identity) you attach to it, mirroring how Google Workspace stores a single verification certificate per SSO profile.

    **Two creation paths, same response shape:**

    - **Server-generated keypair** — pass `generate_keypair: true`. The server creates a self-signed RSA-2048 keypair with 10-year validity. Use this if you don't already have a SAML cert and want the simplest setup.
    - **Bring-your-own keypair** — pass `cert_pem` and `private_key_pem` together. Use this if you want to manage your own crypto or already have a cert/key pair you trust.

    Mutually exclusive: provide either `generate_keypair: true` OR (`cert_pem` + `private_key_pem`), not both.

    **Response always includes `cert_pem`** so you can upload it to Google's Legacy SSO profile in your Workspace admin console. `private_key_pem` is never returned.

    **After creation, you must:**
    1. Upload the returned `cert_pem` to Google Admin Console → Security → Set up SSO with third-party IdP → Legacy SSO profile.
    2. Set Sign-in URL to `https://api.meetingbaas.com/v2/meet-sso/sign-in` and Sign-out URL to `https://api.meetingbaas.com/v2/meet-sso/sign-out` in the same SSO profile. Enable "Use a domain-specific issuer" and assign the SSO profile to all users.
    3. Create one or more Workspace users that bots will sign in as, complete the "Welcome to Workspace" interactive login for each, and set language to "English (United States)".
    4. Add `meet_logins` (one per Workspace user) referencing this `workspace_id`.
    5. Optionally call `POST /v2/meet-workspaces/:workspace_id/verify` to run pre-flight checks.

    **Security:** The cert and key are encrypted at rest using AES-256-GCM. `private_key_pem` is never echoed in any response — including subsequent GETs. If you need it back, you must rotate via PATCH.

    **Per-team uniqueness:** Each `domain` may exist at most once per team. Attempting to create a duplicate returns 409.

    **Error Scenarios:**
    - `409 Conflict`: A workspace for this `domain` already exists.
    - `422 Unprocessable Entity`: Invalid cert/key (parse failure or modulus mismatch); both `generate_keypair` and `cert_pem` provided; neither provided.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-workspaces","method":"post"}]} />


---

## Delete a meet workspace (cascades to its logins)

### Source: ./content/docs/api-v2/reference/meet-workspaces/deleteMeetWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Delete a meet workspace.

    **This cascades to every `meet_login` under the workspace.** All login rows are removed from the database in the same transaction; any bots currently assigned to those logins will have their `assigned_meet_login_id` set to `null` (the row deletion does not stop in-flight bots, but their post-bot accounting will reference a now-deleted login).

    **In-Use Guard:** If any login under this workspace has an active SSO session in flight (`active_session_count > 0`), the request returns 409 instead of deleting. Wait for the bots to finish or stop them first via the bots API. The aggregate count across all child logins is shown in the error message.

    **Operational Note:** This is a hard delete. Any reference to deleted login `credential_id` values from old bot records becomes a dangling reference. The cascade is irreversible — re-creating a workspace gives you a new `workspace_id` even if you reuse the same domain.

    Returns 404 if the workspace is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-workspaces/{workspace_id}","method":"delete"}]} />


---

## Get a meet workspace

### Source: ./content/docs/api-v2/reference/meet-workspaces/getMeetWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get full details for a single meet workspace.

    Returns the same fields as the list endpoint, scoped to one workspace. Useful for confirming the cert that was uploaded to Google matches the one we have on file (compare `cert_pem` against the Verification Certificate in your Google Admin Console).

    **Failure Context:** If `state` is `invalid`, the response includes `last_error_message`, `last_error_at`, and a structured `failure_data` object describing the bot run that triggered the auto-disable. Use this to investigate before re-enabling.

    Returns 404 if the workspace is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-workspaces/{workspace_id}","method":"get"}]} />


---

## Meet Workspaces

Manage Google Meet workspaces for authenticated bots.

### Source: ./content/docs/api-v2/reference/meet-workspaces/index.mdx


Endpoints for the workspaces described in [Google Meet authenticated bots](/docs/api-v2/authenticated-bots/meet).


---

## List meet workspaces

### Source: ./content/docs/api-v2/reference/meet-workspaces/listMeetWorkspaces.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

List all meet workspaces for your team.

    Returns each workspace's metadata including `workspace_id`, `name`, `domain`, `state`, the `cert_pem` (so you can re-upload to Google admin if needed), and any recent failure context. `private_key_pem` is never included.

    **State Field:**
    - `active`: workspace is healthy; bots assigned to logins under this workspace will sign in successfully.
    - `invalid`: the system auto-disabled the workspace because Google rejected our SAML assertion (typically a cert mismatch). Every login under an invalid workspace is blocked from being assigned. Re-upload the correct cert to Google admin and use PATCH to set `state` back to `active`.

    Use this endpoint to inventory your SAML SSO setup or build a dashboard listing workspaces by health.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-workspaces","method":"get"}]} />


---

## Update a meet workspace

### Source: ./content/docs/api-v2/reference/meet-workspaces/updateMeetWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update a meet workspace — rename it, rotate its keypair, or re-enable it after auto-disable.

    **Rename:** pass only `name`.

    **Rotate cert/key:** pass both `cert_pem` and `private_key_pem` together. The new pair takes effect immediately for all logins under this workspace. You must upload the new cert to Google Admin Console at the same time — there is a brief window where the cert in our system and the cert in Google admin can diverge, during which bot sign-ins fail. Coordinate the swap.

    **Re-enable after auto-disable:** pass `state: "active"`. Only valid if the workspace is currently `invalid`. This clears `failure_data`, `last_error_message`, and `last_error_at` atomically. Only do this after fixing the underlying issue (e.g., re-uploading the correct cert to Google admin).

    `domain` is immutable. To change the domain, delete the workspace (after draining its logins) and create a new one.

    **State Restrictions:** PATCH cannot set `state` to `invalid` — that's system-only. Returns 400 if you try.

    **Error Scenarios:**
    - `400 Bad Request`: Attempted to set `state` to a value other than `active`.
    - `404 Not Found`: Workspace not found or does not belong to your team.
    - `422 Unprocessable Entity`: Cert/key parse failure or mismatched pair; `cert_pem` provided without `private_key_pem` (or vice versa).

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/meet-workspaces/{workspace_id}","method":"patch"}]} />


---

## Go back to MeetingBaas storage

### Source: ./content/docs/api-v2/reference/storage/deleteStorageConfig.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Go back to MeetingBaas-managed storage.

    From the next bot onwards, artifacts are stored by MeetingBaas again.

    **Nothing is deleted.** Artifacts already in your buckets stay where they are and stay accessible through the API and signed URLs — bots recorded while the configuration was active keep resolving to it. Your credentials are retained for exactly that purpose. Removing our access to those buckets on your side will make those older artifacts unreadable to us.

    Returns 404 if you have no configuration.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/storage-config","method":"delete"}]} />


---

## Get your storage configuration

### Source: ./content/docs/api-v2/reference/storage/getStorageConfig.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get the object-storage configuration your artifacts are currently written to.

    Returns 404 when you have not configured one — that is the default, and means MeetingBaas stores your artifacts.

    The `secret_access_key` is never returned. `access_key_id` is, so you can tell which credential is in use.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/storage-config","method":"get"}]} />


---

## Storage

Configure, verify, and remove your own S3-compatible storage.

### Source: ./content/docs/api-v2/reference/storage/index.mdx


Endpoints for the storage configuration described in [Bring Your Own Storage](/docs/bring-your-own-storage).


---

## Set your storage configuration

### Source: ./content/docs/api-v2/reference/storage/setStorageConfig.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Point MeetingBaas at object storage you own.

    From the next bot onwards, every artifact we produce for you — recording, audio chunks, raw and diarized transcripts, screenshots and bot logs — is written to your buckets with your credentials. Nothing lands in MeetingBaas storage.

    **Verified before it is accepted.** The ingest key writes a small marker object into each bucket and the service key reads, writes and deletes it — each operation exercised with the credential that will really perform it, which also catches two key pairs that point at different buckets. Ingest upload receives recordings; service upload writes transcripts and reconciled artifacts; read serves artifacts; and delete enforces data retention. If any step fails the request returns 400 with the reason and your existing configuration is left untouched.

    **Settings:** `endpoint`, `region` and `force_path_style` are the same knobs as a self-hosted deployment. Any S3-compatible provider works; enable `force_path_style` for MinIO, Ceph and most self-hosted gateways. The three buckets may all be the same bucket — keys are prefixed with the bot id regardless.

    **Two credentials.** The **ingest** key is write-only (`s3:PutObject`, `s3:PutObjectTagging`, `s3:AbortMultipartUpload`) and is the only one that leaves our infrastructure — it is handed to the recording bot, which runs a browser inside your meeting. Scoped this way, a compromised bot can add objects and nothing else. The **service** key (`s3:GetObject`, `s3:ListBucket`, `s3:PutObject`, `s3:DeleteObject`) stays in our API and does everything else: serving your recordings back, writing transcripts, and deleting artifacts when your retention period expires.

    **Keep the buckets private** — artifacts are served through short-lived signed URLs — but they must be reachable from the public internet, because transcription providers fetch audio directly from a signed URL.

    **Data residency.** By default (`allow_transient_spill: false`) nothing you record ever rests on MeetingBaas storage: if an upload to your bucket fails and retries are exhausted, the artifact is reported as failed and lost rather than parked on our infrastructure. Set it to `true` if you would rather we hold a copy until the upload can be retried.

    **Replacing a configuration is safe.** Calling this again supersedes the previous configuration for new bots only. Bots recorded earlier keep resolving to the storage they were written to, so their artifacts stay readable and deletable — nothing is migrated or re-pointed.

    Returns 200 with the stored configuration.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/storage-config","method":"put"}]} />


---

## Check that MeetingBaas can still use your buckets

### Source: ./content/docs/api-v2/reference/storage/testStorageConfig.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Re-run the access check against your current configuration and record the result.

    Writes, reads back and deletes a marker object in each bucket, exactly as the check that runs when a configuration is set. Use it after rotating a key or changing a bucket policy: credentials that quietly stopped working would otherwise first surface as a failed upload at the end of a real meeting.

    Returns 200 with `ok: true` when the storage is healthy, or 200 with `ok: false` and the reason when it is not — the request succeeded either way, it is the storage that is unhealthy. Returns 404 if you have no configuration.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/storage-config/test","method":"post"}]} />


---

## Create a teams login

### Source: ./content/docs/api-v2/reference/teams-logins/createTeamsLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins","method":"post"}]} />


---

## Delete a teams login

### Source: ./content/docs/api-v2/reference/teams-logins/deleteTeamsLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins/{credential_id}","method":"delete"}]} />


---

## Get a teams login

### Source: ./content/docs/api-v2/reference/teams-logins/getTeamsLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins/{credential_id}","method":"get"}]} />


---

## Get current login pool utilization

### Source: ./content/docs/api-v2/reference/teams-logins/getTeamsLoginUtilization.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins/utilization","method":"get"}]} />


---

## Teams Logins

Manage the Microsoft Teams logins in a workspace login pool.

### Source: ./content/docs/api-v2/reference/teams-logins/index.mdx


Endpoints for the logins described in [Microsoft Teams authenticated bots](/docs/api-v2/authenticated-bots/teams).


---

## List teams logins

### Source: ./content/docs/api-v2/reference/teams-logins/listTeamsLogins.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins","method":"get"}]} />


---

## Update a teams login

### Source: ./content/docs/api-v2/reference/teams-logins/updateTeamsLogin.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-logins/{credential_id}","method":"patch"}]} />


---

## Create a teams workspace

### Source: ./content/docs/api-v2/reference/teams-workspaces/createTeamsWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-workspaces","method":"post"}]} />


---

## Delete a teams workspace (cascades to its logins)

### Source: ./content/docs/api-v2/reference/teams-workspaces/deleteTeamsWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-workspaces/{workspace_id}","method":"delete"}]} />


---

## Get a teams workspace

### Source: ./content/docs/api-v2/reference/teams-workspaces/getTeamsWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-workspaces/{workspace_id}","method":"get"}]} />


---

## Teams Workspaces

Manage Microsoft Teams workspaces for authenticated bots.

### Source: ./content/docs/api-v2/reference/teams-workspaces/index.mdx


Endpoints for the workspaces described in [Microsoft Teams authenticated bots](/docs/api-v2/authenticated-bots/teams).


---

## List teams workspaces

### Source: ./content/docs/api-v2/reference/teams-workspaces/listTeamsWorkspaces.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-workspaces","method":"get"}]} />


---

## Update a teams workspace

### Source: ./content/docs/api-v2/reference/teams-workspaces/updateTeamsWorkspace.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/teams-workspaces/{workspace_id}","method":"patch"}]} />


---

## Bot Chat Message

Bot Chat Message payload structure

### Source: ./content/docs/api-v2/reference/webhooks/botwebhookchatmessage.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that received the chat message

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`message_id`** (string) **Required**
      Unique identifier of the chat message

    - **`sender_id`** (integer | null) **Required**
      Sequential participant ID of the sender. Null if the sender could not be resolved to a participant

    - **`sender_name`** (string) **Required**
      Display name of the message sender

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent

    - **`text`** (string) **Required**
      Text content of the chat message


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "bot_id": "examplebot_id",
    "event_id": null,
    "message_id": "examplemessage_id",
    "sender_id": null,
    "sender_name": "examplesender_name",
    "sent_at": "examplesent_at",
    "text": "exampletext"
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Bot Chat Status

Bot Chat Status payload structure

### Source: ./content/docs/api-v2/reference/webhooks/botwebhookchatstatus.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`available`** (boolean) **Required**
      Whether the bot can send and receive chat in this meeting

    - **`bot_id`** (string) **Required**
      The UUID of the bot this chat status refers to

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event series. Null when the bot was not created from a calendar event

    - **`reason`** ("organizer_disabled" | "panel_not_attached" | "send_failed" | null) **Required**
      Why chat is unavailable. Null when available is true

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "available": true,
    "bot_id": "examplebot_id",
    "event_id": null,
    "reason": null,
    "sent_at": "examplesent_at"
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Bot Completed

Bot Completed payload structure

### Source: ./content/docs/api-v2/reference/webhooks/botwebhookcompleted.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`audio`** (string (uri) | null) **Required**
      Signed URL to download the audio recording. Valid for 4 hours. Null if audio recording is not available or has been deleted

    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that completed

    - **`data_deleted`** (boolean) **Required**
      Whether the bot's data (artifacts, recordings) has been deleted. True if data has been permanently removed

    - **`diarization`** (string (uri) | null) **Required**
      Signed URL to download the speaker diarization data. Valid for 4 hours. Null if diarization is not available or has been deleted

    - **`duration_seconds`** (integer | null) **Required**

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`exited_at`** (string (date-time) | null) **Required**
      ISO 8601 timestamp when the bot exited the meeting. Null if exit time is not available

    - **`joined_at`** (string (date-time) | null) **Required**
      ISO 8601 timestamp when the bot joined the meeting. Null if join time is not available

    - **`participants`** (object[]) **Required**
      List of participants who joined the meeting with their names and metadata. Empty array if participant information is not available

    - **`raw_transcription`** (string (uri) | null) **Required**
      Signed URL to download the raw transcription file. Valid for 4 hours. Null if raw transcription is not available or has been deleted

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent

    - **`speakers`** (object[]) **Required**
      List of speakers detected in the meeting with their names and metadata. Empty array if speaker information is not available

    - **`transcription`** (string (uri) | null) **Required**
      Signed URL to download the processed transcription file. Valid for 4 hours. Null if transcription is not available or has been deleted

    - **`transcription_ids`** (string[] | null) **Required**
      Array of transcription job IDs from the transcription provider. Null if transcription was not enabled or if IDs are not available

    - **`transcription_provider`** (string | null) **Required**
      The transcription provider used (e.g., 'gladia', 'deepgram', 'assemblyai'). Null if transcription was not enabled or if provider information is not available

    - **`video`** (string (uri) | null) **Required**
      Signed URL to download the video recording. Valid for 4 hours. Null if video recording is not available or has been deleted


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "audio": null,
    "bot_id": "examplebot_id",
    "data_deleted": true,
    "diarization": null,
    "duration_seconds": null,
    "event_id": null,
    "exited_at": null,
    "joined_at": null,
    "participants": [],
    "raw_transcription": null,
    "sent_at": "examplesent_at",
    "speakers": [],
    "transcription": null,
    "transcription_ids": [],
    "transcription_provider": null,
    "video": null
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Bot Failed

Bot Failed payload structure

### Source: ./content/docs/api-v2/reference/webhooks/botwebhookfailed.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that failed

    - **`error_code`** (string) **Required**
      Machine-readable error code for programmatic handling. Common codes include 'MEETING_NOT_FOUND', 'MEETING_ENDED', 'BOT_CRASHED', etc.

    - **`error_message`** (string) **Required**
      Human-readable error message describing why the bot failed

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`sent_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when this webhook was sent


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "bot_id": "examplebot_id",
    "error_code": "exampleerror_code",
    "error_message": "exampleerror_message",
    "event_id": null,
    "sent_at": "examplesent_at"
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Bot Status Change

Bot Status Change payload structure

### Source: ./content/docs/api-v2/reference/webhooks/botwebhookstatuschange.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |
| `extra` | object | null | Yes | Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`bot_id`** (string (uuid)) **Required**
      The UUID of the bot that changed status

    - **`event_id`** (string (uuid) | null) **Required**
      The UUID of the calendar event associated with this bot. Null for non-calendar bots

    - **`status`** (object) **Required**
      Status information with code, timestamp, and optional status-specific fields


- **`event`** (string) **Required**
  The webhook event type

- **`extra`** (object | null) **Required**
  Additional metadata provided when creating the bot. This is user-defined data that can be used for correlation or tracking


## Example

```json
{
  "data": {
    "bot_id": "examplebot_id",
    "event_id": null,
    "status": {
      "attempt": 0,
      "code": "examplecode",
      "created_at": "examplecreated_at",
      "error_message": "exampleerror_message",
      "max": 0,
      "start_time": 0
    }
  },
  "event": "exampleevent",
  "extra": null
}
```


---

## Calendar Connection Created

Calendar Connection Created payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookconnectioncreated.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`account_email`** (string) **Required**
      The email address associated with the calendar account

    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the newly created calendar connection

    - **`calendar_platform`** ("google" | "microsoft") **Required**
      The calendar platform. Either 'google' for Google Calendar or 'microsoft' for Microsoft Outlook/365

    - **`created_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when the calendar connection was created

    - **`status`** ("active" | "error" | "revoked" | "permission_denied") **Required**
      The current status of the calendar connection. Possible values: 'active' (connection is working), 'error' (connection has errors), 'revoked' (OAuth access was revoked), 'permission_denied' (insufficient permissions)


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "account_email": "exampleaccount_email",
    "calendar_id": "examplecalendar_id",
    "calendar_platform": "examplecalendar_platform",
    "created_at": "examplecreated_at",
    "status": "examplestatus"
  },
  "event": "exampleevent"
}
```


---

## Calendar Connection Deleted

Calendar Connection Deleted payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookconnectiondeleted.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the deleted calendar connection

    - **`calendar_platform`** ("google" | "microsoft") **Required**
      The calendar platform. Either 'google' for Google Calendar or 'microsoft' for Microsoft Outlook/365

    - **`deleted_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when the calendar connection was deleted


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "calendar_id": "examplecalendar_id",
    "calendar_platform": "examplecalendar_platform",
    "deleted_at": "exampledeleted_at"
  },
  "event": "exampleevent"
}
```


---

## Calendar Connection Updated

Calendar Connection Updated payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookconnectionupdated.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`account_email`** (string) **Required**
      The email address associated with the calendar account

    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the updated calendar connection

    - **`calendar_platform`** ("google" | "microsoft") **Required**
      The calendar platform. Either 'google' for Google Calendar or 'microsoft' for Microsoft Outlook/365

    - **`created_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when the calendar connection was originally created

    - **`status`** ("active" | "error" | "revoked" | "permission_denied") **Required**
      The current status of the calendar connection after the update. Possible values: 'active' (connection is working), 'error' (connection has errors), 'revoked' (OAuth access was revoked), 'permission_denied' (insufficient permissions)

    - **`updated_at`** (string (date-time)) **Required**
      ISO 8601 timestamp when the calendar connection was updated


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "account_email": "exampleaccount_email",
    "calendar_id": "examplecalendar_id",
    "calendar_platform": "examplecalendar_platform",
    "created_at": "examplecreated_at",
    "status": "examplestatus",
    "updated_at": "exampleupdated_at"
  },
  "event": "exampleevent"
}
```


---

## Calendar Event Cancelled

Calendar Event Cancelled payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookeventcancelled.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the calendar connection where the event was cancelled

    - **`cancelled_instances`** (object[]) **Required**
      Array of event instances that were cancelled. For one-off events, this contains a single instance. For recurring events, this contains all instances that were cancelled

    - **`event_type`** ("one_off" | "recurring") **Required**
      The type of event. 'one_off' for single events, 'recurring' for events that are part of a recurring series

    - **`series_id`** (string (uuid) | null) **Required**
      The UUID of the event series. Null only in rare cases where the series relationship could not be established


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "calendar_id": "examplecalendar_id",
    "cancelled_instances": [],
    "event_type": "exampleevent_type",
    "series_id": null
  },
  "event": "exampleevent"
}
```


---

## Calendar Event Created

Calendar Event Created payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookeventcreated.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the calendar connection where the event was created

    - **`event_type`** ("one_off" | "recurring") **Required**
      The type of event. 'one_off' for single events, 'recurring' for events that are part of a recurring series

    - **`instances`** (object[]) **Required**
      Array of event instances that were created. For one-off events, this contains a single instance. For recurring events, this contains all instances that were created

    - **`series_bot_scheduled`** (boolean) **Required**
      Whether a bot has been scheduled for all occurrences of this series. True if a calendar bot schedule exists for the entire series

    - **`series_id`** (string (uuid) | null) **Required**
      The UUID of the event series. Null only in rare cases where the series relationship could not be established


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "calendar_id": "examplecalendar_id",
    "event_type": "exampleevent_type",
    "instances": [],
    "series_bot_scheduled": true,
    "series_id": null
  },
  "event": "exampleevent"
}
```


---

## Calendar Events Synced

Calendar Events Synced payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookeventssynced.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the calendar connection that was synced

    - **`events`** (object[]) **Required**
      Array of event series that were synced. Each series contains its event instances


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "calendar_id": "examplecalendar_id",
    "events": []
  },
  "event": "exampleevent"
}
```


---

## Calendar Event Updated

Calendar Event Updated payload structure

### Source: ./content/docs/api-v2/reference/webhooks/calendarwebhookeventupdated.mdx




## Payload Structure

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `data` | object | Yes |  |
| `event` | string | Yes | The webhook event type |

## Field Details

- **`data`** (object) **Required**

  Properties:
    - **`affected_instances`** (object[]) **Required**
      Array of event instances that were affected by the update. This includes the instance that was directly updated and any related instances

    - **`calendar_id`** (string (uuid)) **Required**
      The UUID of the calendar connection where the event was updated

    - **`event_type`** ("one_off" | "recurring") **Required**
      The type of event. 'one_off' for single events, 'recurring' for events that are part of a recurring series

    - **`is_exception`** (boolean) **Required**
      Whether the updated instance is an exception to a recurring series. True if this instance has been modified differently from the recurring pattern

    - **`series_bot_scheduled`** (boolean) **Required**
      Whether a bot has been scheduled for all occurrences of this series. True if a calendar bot schedule exists for the entire series

    - **`series_id`** (string (uuid) | null) **Required**
      The UUID of the event series. Null only in rare cases where the series relationship could not be established


- **`event`** (string) **Required**
  The webhook event type


## Example

```json
{
  "data": {
    "affected_instances": [],
    "calendar_id": "examplecalendar_id",
    "event_type": "exampleevent_type",
    "is_exception": true,
    "series_bot_scheduled": true,
    "series_id": null
  },
  "event": "exampleevent"
}
```


---

## Webhook Payloads

Reference documentation for all webhook payload structures

### Source: ./content/docs/api-v2/reference/webhooks/index.mdx


This section contains reference documentation for all webhook payload structures sent by Meeting BaaS v2.

## Bot Webhooks

- [Bot Webhook Chat Message](/docs/api-v2/reference/webhooks/botwebhookchatmessage)
- [Bot Webhook Chat Status](/docs/api-v2/reference/webhooks/botwebhookchatstatus)
- [Bot Webhook Completed](/docs/api-v2/reference/webhooks/botwebhookcompleted)
- [Bot Webhook Failed](/docs/api-v2/reference/webhooks/botwebhookfailed)
- [Bot Webhook Status Change](/docs/api-v2/reference/webhooks/botwebhookstatuschange)

## Calendar Webhooks

- [Calendar Webhook Connection Created](/docs/api-v2/reference/webhooks/calendarwebhookconnectioncreated)
- [Calendar Webhook Connection Deleted](/docs/api-v2/reference/webhooks/calendarwebhookconnectiondeleted)
- [Calendar Webhook Connection Updated](/docs/api-v2/reference/webhooks/calendarwebhookconnectionupdated)
- [Calendar Webhook Event Cancelled](/docs/api-v2/reference/webhooks/calendarwebhookeventcancelled)
- [Calendar Webhook Event Created](/docs/api-v2/reference/webhooks/calendarwebhookeventcreated)
- [Calendar Webhook Event Updated](/docs/api-v2/reference/webhooks/calendarwebhookeventupdated)
- [Calendar Webhook Events Synced](/docs/api-v2/reference/webhooks/calendarwebhookeventssynced)


---

## Create a Zoom credential

### Source: ./content/docs/api-v2/reference/zoom-credentials/createZoomCredential.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Create a new Zoom credential for your team.

    Zoom credentials store your Zoom OAuth App credentials (client_id and client_secret) securely encrypted. You can create two types of credentials:

    **App-only credentials:** Provide only `name`, `client_id`, and `client_secret`. These credentials can be used for SDK authentication when bots join meetings.

    **User-authorized credentials:** Additionally provide `authorization_code` and `redirect_uri`. The API will exchange the authorization code for OAuth tokens, enabling OBF (On-Behalf-Of) token support. OBF tokens allow bots to join meetings on behalf of a specific Zoom user. The authorising user's `zoom_email` and `zoom_display_name` are captured from Zoom's `/users/me` API at exchange time (requires the `user:read:user` scope) and returned in the response so you can show end users which Zoom account is connected.

    **Custom Metadata:** Pass an optional `extra` JSON object to tag the credential with your own key-value pairs (for example an internal user ID, environment, or tenant). The data is stored as-is, returned by all credential endpoints, and is filterable on the list endpoint via the `extra` query parameter.

    **Security:** All credentials are encrypted at rest using AES-256-GCM. Client secrets and OAuth tokens are never returned in API responses.

    **OAuth Flow:** To obtain an authorization code, redirect users to Zoom's OAuth authorization endpoint and capture the code from the callback. Ensure your redirect URI exactly matches the one registered in your Zoom OAuth App.

    **Error Scenarios:**
    - `400 Bad Request`: Invalid input or missing redirect_uri when authorization_code is provided
    - `400 Bad Request`: Failed to exchange authorization code (invalid code or redirect_uri mismatch)

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/zoom-credentials","method":"post"}]} />


---

## Delete a Zoom credential

### Source: ./content/docs/api-v2/reference/zoom-credentials/deleteZoomCredential.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Delete a Zoom credential (soft delete).

    The credential is marked as deleted and will no longer appear in list responses. Bots currently using this credential will fail to fetch OBF tokens.

    **Impact on Bots:** If bots are configured to use this credential (via `zoom_config.credential_id`), they will fail with an error when trying to fetch OBF tokens. Make sure to update any bot configurations before deleting a credential.

    **Soft Delete:** The credential is soft-deleted and can potentially be restored by support if needed. All associated encrypted data remains in the database.

    Returns 404 if the credential is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/zoom-credentials/{id}","method":"delete"}]} />


---

## Get a Zoom credential

### Source: ./content/docs/api-v2/reference/zoom-credentials/getZoomCredential.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Get detailed information about a specific Zoom credential.

    Returns the credential's metadata including its current state and any recent errors. Sensitive fields (client_secret, OAuth tokens) are never included.

    For "user" type credentials, the response also includes `zoom_email` and `zoom_display_name` (captured from Zoom's `/users/me` API at OAuth time) and any `extra` JSON metadata you attached at creation or via `PATCH`.

    **Error Tracking:** The `last_error_message` and `last_error_at` fields show the most recent OBF token fetch failure. Check these fields if bots using this credential are failing to join meetings.

    Returns 404 if the credential is not found or does not belong to your team.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/zoom-credentials/{id}","method":"get"}]} />


---

## Zoom Credentials

Manage the Zoom credentials used to send authenticated bots.

### Source: ./content/docs/api-v2/reference/zoom-credentials/index.mdx


Endpoints for the credentials described in [Zoom credentials](/docs/api-v2/authenticated-bots/zoom/credentials).


---

## List Zoom credentials

### Source: ./content/docs/api-v2/reference/zoom-credentials/listZoomCredentials.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

List all Zoom credentials for your team.

    Returns all non-deleted credentials with their metadata. Sensitive fields (client_secret, OAuth tokens) are never included in responses.

    **Response Fields:**
    - `credential_id`: UUID to reference this credential in bot requests
    - `name`: User-friendly name for identification
    - `credential_type`: "app" (SDK only) or "user" (with OAuth tokens)
    - `zoom_user_id`: The Zoom user ID (only for "user" type)
    - `zoom_email` / `zoom_display_name`: The authorising Zoom user's email and display name, captured from Zoom's `/users/me` API at OAuth time (only for "user" type, requires the `user:read:user` scope)
    - `state`: "active" or "invalid"
    - `last_error_message`: Last OBF token fetch error (if any)
    - `extra`: The optional user-supplied JSON metadata attached to the credential

    **Filtering:** Narrow the result set with optional query parameters (combined with AND):
    - `name`, `zoom_email`, `zoom_display_name`: case-insensitive partial match
    - `zoom_user_id`: exact match
    - `credential_type`, `state`: comma-separated enum lists (e.g. `credential_type=user`, `state=active,invalid`)
    - `extra`: `key:value` pairs against the `extra` JSON payload, comma-separated for multiple conditions (e.g. `extra=internal_user_id:u_42,environment:production`). Values are matched exactly (case-sensitive); credentials missing the key are excluded.

    **Error Tracking:** If bots fail to fetch OBF tokens using a credential, the error is recorded in `last_error_message` and `last_error_at`. These fields are cleared on successful OBF token fetch.

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/zoom-credentials","method":"get"}]} />


---

## Update a Zoom credential

### Source: ./content/docs/api-v2/reference/zoom-credentials/updateZoomCredential.mdx


{/* This file was generated by Fumadocs. Do not edit this file directly. Any changes should be made by running the generation command again. */}

Update an existing Zoom credential.

    You can update the credential name, SDK credentials (client_id/client_secret), the user-supplied `extra` metadata, or re-authorize with new OAuth tokens.

    **Updating Name:** Provide only `name` to rename the credential.

    **Updating SDK Credentials:** Provide both `client_id` and `client_secret` together to update the SDK credentials.

    **Updating Custom Metadata:** Provide `extra` to replace the credential's metadata payload, or send `"extra": null` to clear it.

    **Re-authorizing:** Provide `authorization_code`, `redirect_uri`, `client_id`, and `client_secret` to exchange a new authorization code for fresh OAuth tokens. This also refreshes `zoom_email` and `zoom_display_name` from Zoom's `/users/me` API, resets the credential state to "active", and clears any error messages.

    **Error Scenarios:**
    - `400 Bad Request`: Missing redirect_uri when authorization_code is provided
    - `400 Bad Request`: Failed to exchange authorization code
    - `404 Not Found`: Credential not found or does not belong to your team

<APIPage document={"./openapi-v2.json"} operations={[{"path":"/v2/zoom-credentials/{id}","method":"patch"}]} />


---

## Streaming

Real-time audio streaming with bidirectional WebSocket support

### Source: ./content/docs/api-v2/streaming.mdx


Meeting BaaS v2 supports real-time audio streaming over WebSocket, allowing you to receive meeting audio as it happens and optionally send audio back into the meeting. This enables use cases like live transcription, real-time translation, AI-powered meeting assistants, and speaking bots.

## Overview

Streaming provides:

- **Output Streaming**: Receive the meeting's mixed audio in real time via WebSocket
- **Input Streaming**: Send audio into the meeting so participants can hear it (for speaking bots, AI agents, etc.)
- **Bidirectional Streaming**: Combine both - receive meeting audio and speak back - using a single or two separate WebSocket connections
- **Managed Real-Time Transcription**: Let Meeting BaaS run real-time speech-to-text and stream transcript events to your WebSocket endpoint, with a choice of providers
- **Speaker Diarization**: Receive real-time speaker state updates as JSON messages alongside the audio stream
- **Configurable Sample Rate**: Choose from 16,000 Hz, 24,000 Hz (default), 32,000 Hz, or 48,000 Hz
- **Works on All Platforms**: Google Meet, Microsoft Teams, and Zoom

## Enabling Streaming

To enable streaming, include `streaming_enabled` and `streaming_config` in your bot creation request:

```json
{
  "meeting_url": "https://meet.google.com/abc-defg-hij",
  "bot_name": "AI Assistant",
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": "wss://your-server.com/audio-stream",
    "input_url": null,
    "audio_frequency": 16000
  }
}
```

### Configuration Fields

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `mode` | `string` | `audio` | Streaming mode. `audio` streams raw audio over WebSocket; `transcription` runs managed real-time speech-to-text and streams JSON transcript events to `output_url` over WebSocket |
| `output_url` | `string \| null` | `null` | When `mode` is `audio`: WebSocket URL where the bot sends meeting audio (optional). When `mode` is `transcription`: WebSocket URL where the bot sends transcript events as JSON messages - **required and non-null** in this mode |
| `input_url` | `string \| null` | `null` | WebSocket URL from which the bot receives audio to play into the meeting |
| `audio_frequency` | `integer` | `24000` | Sample rate in Hz. Supported: `16000`, `24000`, `32000`, `48000` |
| `transcription` | `object \| null` | `null` | Real-time STT provider configuration. Required when `mode` is `transcription` (see [Managed Real-Time Transcription](#managed-real-time-transcription)) |

<Callout type="info">
  In `audio` mode, provide `output_url` to receive meeting audio, `input_url` to send audio into the meeting, or both for bidirectional streaming - set either to `null` if you only need one direction. In `transcription` mode, `output_url` is required (bot creation fails without it) and receives JSON transcript messages instead of raw audio.
</Callout>

## Streaming Modes

### Output Only (Receive Meeting Audio)

Use this mode when you want to process meeting audio in real time - for example, to feed it into your own transcription engine, AI model, or analytics pipeline.

```json
{
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": "wss://your-server.com/audio-stream",
    "input_url": null,
    "audio_frequency": 24000
  }
}
```

Your WebSocket server receives:
- A **handshake message** (JSON) when the connection opens
- **Binary audio chunks** (raw PCM) every 100ms
- **Speaker state updates** (JSON) when speakers change

### Input Only (Send Audio into the Meeting)

Use this mode when you want to inject audio into the meeting without processing the output - for example, playing pre-recorded announcements or TTS audio.

```json
{
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": null,
    "input_url": "wss://your-server.com/audio-input",
    "audio_frequency": 24000
  }
}
```

Your WebSocket server sends binary audio chunks to the bot, and participants in the meeting hear the audio.

### Bidirectional (Receive and Send Audio)

Use this mode for interactive AI agents and speaking bots. The bot receives meeting audio, you process it (e.g., speech-to-text → LLM → text-to-speech), and send audio back.

**Option A: Same URL for both directions**

When `input_url` and `output_url` are the same, the bot uses a single bidirectional WebSocket connection:

```json
{
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": "wss://your-server.com/audio",
    "input_url": "wss://your-server.com/audio",
    "audio_frequency": 24000
  }
}
```

**Option B: Separate URLs**

When the URLs differ, the bot opens two separate WebSocket connections - one for sending audio to your server, and one for receiving audio from your server:

```json
{
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": "wss://your-server.com/audio-out",
    "input_url": "wss://your-server.com/audio-in",
    "audio_frequency": 24000
  }
}
```

### Managed Real-Time Transcription

Set `mode` to `"transcription"` to have Meeting BaaS run real-time speech-to-text for you and **stream transcript events to your `output_url` over WebSocket** as the meeting happens - no need to run your own STT engine on the audio stream.

```json
{
  "streaming_enabled": true,
  "streaming_config": {
    "mode": "transcription",
    "output_url": "wss://your-server.com/transcripts",
    "transcription": {
      "provider": "gladia",
      "api_key": null,
      "custom_params": null,
      "region": null
    }
  }
}
```

The `streaming_config.transcription` object configures the real-time STT provider:

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `provider` | `string` | `gladia` | Real-time STT provider: `gladia`, `deepgram`, `assemblyai`, `speechmatics`, `soniox`, or `elevenlabs` (streaming-only) |
| `api_key` | `string \| null` | `null` | Your provider API key (BYOK). Leave `null` to use the platform key |
| `custom_params` | `object \| null` | `null` | Provider-specific advanced options, forwarded to the provider's **live session API** (see [Custom Parameters](#custom-parameters-live-vs-batch)) |
| `region` | `string \| null` | `null` | Provider API region. When omitted, provider defaults apply (`gladia=eu-west`, `deepgram=eu`, `assemblyai=eu`, `speechmatics=eu1`, `soniox=us`, `elevenlabs=global`) |

<Callout type="info">
  All [batch transcription providers](/docs/api-v2/transcription#transcription-providers) are available for real-time streaming, plus **ElevenLabs**, which is streaming-only. In `transcription` mode, `output_url` is still a **WebSocket** endpoint (`wss://`) - the bot opens a WebSocket connection to it and sends JSON text messages. It does not send HTTP POST requests.
</Callout>

#### Custom Parameters (live vs. batch)

`custom_params` is forwarded to the provider's **live session API** - for Gladia, that is [`POST /v2/live`](https://docs.gladia.io/api-reference/v2/live/init), not the [pre-recorded API](https://docs.gladia.io/api-reference/v2/pre-recorded/init) used for [batch transcription](/docs/api-v2/transcription). The two APIs accept **different shapes**, and reusing batch-shaped params is the most common mistake: for example, Gladia's live API nests translation under `realtime_processing`, while the batch API takes `translation_config` at the top level.

```json
{
  "streaming_config": {
    "mode": "transcription",
    "output_url": "wss://your-server.com/transcripts",
    "transcription": {
      "provider": "gladia",
      "custom_params": {
        "language_config": { "languages": ["ru"] },
        "realtime_processing": {
          "translation": true,
          "translation_config": { "target_languages": ["en", "de", "it"] }
        }
      }
    }
  }
}
```

`custom_params` is validated against the provider's live schema when you create the bot - unknown fields are rejected with a `400` that points at the correct live-API location where one exists (e.g. `translation_config` → `realtime_processing.translation_config`).

The same batch-vs-live distinction applies to every provider - always use the provider's **real-time/streaming** parameter reference, not the pre-recorded one:

| Provider | Live API parameters |
|----------|--------------------|
| Gladia | [Live init](https://docs.gladia.io/api-reference/v2/live/init) |
| Deepgram | [Streaming API](https://developers.deepgram.com/docs/streaming) |
| AssemblyAI | [Streaming Speech-to-Text](https://www.assemblyai.com/docs/speech-to-text/streaming) |
| Speechmatics | [Real-Time API](https://docs.speechmatics.com/rt-api-ref) |
| Soniox | [Real-Time API](https://soniox.com/docs) |
| ElevenLabs | [Speech-to-Text](https://elevenlabs.io/docs/capabilities/speech-to-text) (params not validated at creation - errors surface via the `error` event) |

<Callout type="warn">
  `encoding`, `sample_rate`, `bit_depth` and `channels` are set by the platform and cannot be overridden through `custom_params`. To control the audio sample rate, use `streaming_config.audio_frequency`.
</Callout>

#### Transcription Session Events

In `transcription` mode, the bot sends three event types to `output_url`, all sharing the `{ "event", "bot_id", "data" }` envelope:

| Event | When | `data` |
|-------|------|--------|
| `session.started` | The provider transcription session is live - transcript segments will follow | `{ "provider": "gladia" }` |
| `transcript.segment` | One per transcript piece (partial and final) | See [Transcript Events](#transcript-events) |
| `error` | The transcription session failed to start or died mid-meeting | `{ "code": "transcription_session_failed", "message": "..." }` |

If you receive `error`, live transcription is down for the rest of the meeting - the `message` field carries the provider's reason (e.g. rejected parameters). Recording and [batch transcription](/docs/api-v2/transcription) are unaffected. Treat a connection that never receives `session.started` as not yet live rather than silent.

The bot also sends standard WebSocket ping frames roughly every 30 seconds so intermediaries (e.g. Cloudflare tunnels, which drop idle connections after ~100s) keep the connection open through quiet stretches of the meeting. Most WebSocket libraries answer pings automatically - no action needed.

#### Transcript Events

Your WebSocket server receives JSON text messages, one per transcript segment. Every message has the same envelope:

```json
{
  "event": "transcript.segment",
  "bot_id": "123e4567-e89b-12d3-a456-426614174000",
  "data": {
    "text": "Hello everyone, let's get started.",
    "isFinal": true,
    "utteranceStart": 12.34,
    "utteranceEnd": 15.02,
    "confidence": 0.97,
    "words": [
      { "text": "Hello", "start": 12.34, "end": 12.61, "confidence": 0.98 }
    ],
    "speaker": { "name": "John Doe", "id": 1 }
  }
}
```

| Field | Type | Description |
|-------|------|-------------|
| `event` | `string` | `"transcript.segment"` for transcript messages (see [Transcription Session Events](#transcription-session-events) for the other event types) |
| `bot_id` | `string` | UUID of the bot |
| `data.text` | `string` | Transcribed text for this segment |
| `data.isFinal` | `boolean` | `false` for partial (interim) segments, `true` for final segments (see [Partial vs. Final Segments](#partial-vs-final-segments)) |
| `data.utteranceStart` | `number` | Utterance start time in seconds |
| `data.utteranceEnd` | `number` | Utterance end time in seconds |
| `data.confidence` | `number` | Overall confidence score for the segment (0-1), when the provider reports one |
| `data.words` | `array` | Word-level timings: `{ text, start, end, confidence?, speaker? }` |
| `data.speaker` | `object \| null` | Active speaker at the time of the segment: `{ name, id }`, or `null` when unknown |

The `event` and `bot_id` envelope fields are always present. Fields under `data` are provider-dependent - treat all of them as optional.

#### Partial vs. Final Segments

Messages carry no explicit segment or utterance identifier. Partial segments (`isFinal: false`) are progressive snapshots of the utterance currently being spoken - each new partial for that utterance replaces the previous one, and the final segment (`isFinal: true`) supersedes all partials for it. Correlate them by time: partials and their final cover overlapping `utteranceStart`/`utteranceEnd` ranges. The simplest robust approach is to use partials for live display only (always replacing the last partial shown) and build your stored transcript exclusively from `isFinal: true` segments.

If the WebSocket connection drops, the bot reconnects with exponential backoff (1s doubling up to 60s) and buffers up to 100 transcript events while disconnected, flushing them on reconnect. Events beyond the buffer limit are dropped.

## WebSocket Protocol

### Connection Lifecycle

1. The bot joins the meeting and establishes WebSocket connection(s) to your server
2. Immediately sends a **handshake message** (JSON text) on the output connection
3. Begins streaming **binary audio chunks** every 100ms
4. Sends **speaker state updates** (JSON text) whenever the active speakers change
5. On the input connection, the bot listens for **binary audio chunks** from your server
6. When the meeting ends or the bot leaves, the WebSocket connections close

### Handshake Message

When the output WebSocket connection opens, the bot sends a JSON text message:

```json
{
  "protocol_version": 2,
  "bot_id": "123e4567-e89b-12d3-a456-426614174000",
  "offset": 0.0,
  "sample_rate": 24000,
  "start_time": null
}
```

| Field | Type | Description |
|-------|------|-------------|
| `protocol_version` | `number` | Protocol version. May vary by meeting platform (currently `1` or `2`). Treat as informational - do not depend on a specific value. |
| `bot_id` | `string` | UUID of the bot |
| `offset` | `number` | Time offset in seconds. Currently always `0.0`: every connection (including reconnects) starts a fresh audio stream, so audio timing should be computed from the handshake receipt time plus the cumulative sample count. |
| `sample_rate` | `number` | The audio sample rate in Hz, matching your `audio_frequency` config |
| `start_time` | `number` or `null` | Epoch **milliseconds** when audio capture started, or `null` if capture has not started yet. The handshake is sent again with the updated value as soon as capture starts, before the first audio chunk. |

Use this message to initialize your audio processing pipeline with the correct sample rate and to associate the stream with a specific bot.

To timestamp the audio stream: `audio_time_ms = handshake_receipt_time_ms + (offset + cumulative_samples / sample_rate) * 1000`. Audio capture starts when the bot opens the meeting page, which is later than `joined_at` in the bot details. On reconnection the bot sends a new handshake with `offset` reset to `0.0`, so restart the clock; audio during the disconnection is dropped.

### Output Audio Chunks (Bot → Your Server)

After the handshake, the bot sends **binary WebSocket messages** containing raw audio data:

| Property | Value |
|----------|-------|
| **Format** | Signed 16-bit PCM |
| **Channels** | Mono (1 channel) |
| **Sample Rate** | As configured in `audio_frequency` (default 24,000 Hz) |
| **Chunk Duration** | 100ms |
| **Samples per Chunk** | `audio_frequency / 10` (e.g., 2,400 at 24kHz) |
| **Bytes per Chunk** | `samples × 2` (e.g., 4,800 bytes at 24kHz) |

The audio is the mixed meeting audio - all participants' audio combined into a single mono stream. Each chunk represents exactly 100 milliseconds of audio.

<Callout type="info">
  The binary messages contain **raw PCM samples only** - no headers, framing, or metadata. Each message is a sequence of signed 16-bit integers representing audio samples.
</Callout>

### Speaker State Updates (Bot → Your Server)

Alongside audio chunks, the bot sends **JSON text messages** with real-time speaker information whenever the active speakers change:

```json
[
  {
    "name": "John Doe",
    "id": 1,
    "timestamp": 1788284782279,
    "isSpeaking": true
  },
  {
    "name": "Jane Smith",
    "id": 2,
    "timestamp": 1788284782279,
    "isSpeaking": false
  }
]
```

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Participant's display name |
| `id` | `number` or `null` | Sequential participant ID (stable within a session) |
| `timestamp` | `number` | Unix timestamp in **milliseconds** (the moment the speaker state was observed) |
| `isSpeaking` | `boolean` | Whether the participant is currently speaking |

These updates are sent on the **output WebSocket** as JSON text messages. Your server can distinguish them from audio chunks by checking the WebSocket message type: **text** messages are speaker state, **binary** messages are audio.

### Input Audio Chunks (Your Server → Bot)

To send audio into the meeting, your server sends **binary WebSocket messages** on the input connection:

| Property | Value |
|----------|-------|
| **Format** | Signed 16-bit PCM |
| **Channels** | Mono (1 channel) |
| **Sample Rate** | Must match the configured `audio_frequency` |

The bot receives these chunks and plays them into the meeting - all participants will hear the audio. There is no strict chunk size requirement for input audio, but sending in consistent intervals (e.g., every 20-100ms) produces the smoothest playback.

<Callout type="warning">
  The input audio sample rate **must match** the `audio_frequency` you configured. Mismatched sample rates will cause audio distortion.
</Callout>

## Reconnection

The bot automatically reconnects to your WebSocket server if the connection drops:

- Uses **exponential backoff**: 1s, 2s, 4s, 8s, ... up to 60s maximum
- Resends the **handshake message** after reconnecting
- Audio chunks sent during disconnection are **not buffered** - they are dropped

Your WebSocket server should be prepared to receive a new handshake message at any time, indicating a reconnection.

## Examples

### Creating a Bot with Output Streaming

<Tabs items={['Bash', 'Python', 'JavaScript']}>
  <Tab value="Bash">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/bots" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "meeting_url": "https://meet.google.com/abc-defg-hij",
               "bot_name": "Audio Listener",
               "streaming_enabled": true,
               "streaming_config": {
                 "output_url": "wss://your-server.com/audio-stream",
                 "input_url": null,
                 "audio_frequency": 24000
               }
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.post(
        "https://api.meetingbaas.com/v2/bots",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "meeting_url": "https://meet.google.com/abc-defg-hij",
            "bot_name": "Audio Listener",
            "streaming_enabled": True,
            "streaming_config": {
                "output_url": "wss://your-server.com/audio-stream",
                "input_url": None,
                "audio_frequency": 24000,
            },
        },
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    fetch("https://api.meetingbaas.com/v2/bots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        meeting_url: "https://meet.google.com/abc-defg-hij",
        bot_name: "Audio Listener",
        streaming_enabled: true,
        streaming_config: {
          output_url: "wss://your-server.com/audio-stream",
          input_url: null,
          audio_frequency: 24000,
        },
      }),
    })
      .then((response) => response.json())
      .then((data) => console.log(data.data.bot_id));
    ```
  </Tab>
</Tabs>

### Creating a Bidirectional Speaking Bot

<Tabs items={['Bash', 'Python', 'JavaScript']}>
  <Tab value="Bash">
    ```bash
    curl -X POST "https://api.meetingbaas.com/v2/bots" \
         -H "Content-Type: application/json" \
         -H "x-meeting-baas-api-key: YOUR-API-KEY" \
         -d '{
               "meeting_url": "https://meet.google.com/abc-defg-hij",
               "bot_name": "AI Meeting Assistant",
               "streaming_enabled": true,
               "streaming_config": {
                 "output_url": "wss://your-server.com/audio",
                 "input_url": "wss://your-server.com/audio",
                 "audio_frequency": 24000
               }
             }'
    ```
  </Tab>
  <Tab value="Python">
    ```python
    import requests

    response = requests.post(
        "https://api.meetingbaas.com/v2/bots",
        headers={
            "Content-Type": "application/json",
            "x-meeting-baas-api-key": "YOUR-API-KEY",
        },
        json={
            "meeting_url": "https://meet.google.com/abc-defg-hij",
            "bot_name": "AI Meeting Assistant",
            "streaming_enabled": True,
            "streaming_config": {
                "output_url": "wss://your-server.com/audio",
                "input_url": "wss://your-server.com/audio",
                "audio_frequency": 24000,
            },
        },
    )
    print(response.json())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    fetch("https://api.meetingbaas.com/v2/bots", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-meeting-baas-api-key": "YOUR-API-KEY",
      },
      body: JSON.stringify({
        meeting_url: "https://meet.google.com/abc-defg-hij",
        bot_name: "AI Meeting Assistant",
        streaming_enabled: true,
        streaming_config: {
          output_url: "wss://your-server.com/audio",
          input_url: "wss://your-server.com/audio",
          audio_frequency: 24000,
        },
      }),
    })
      .then((response) => response.json())
      .then((data) => console.log(data.data.bot_id));
    ```
  </Tab>
</Tabs>

### WebSocket Server (Receiving Audio)

Here's how to build a WebSocket server that receives and processes the stream:

<Tabs items={['Python', 'JavaScript']}>
  <Tab value="Python">
    ```python
    import asyncio
    import json
    import numpy as np
    import websockets

    async def handle_stream(websocket):
        async for message in websocket:
            if isinstance(message, str):
                # JSON message - either handshake or speaker state
                data = json.loads(message)

                if "protocol_version" in data:
                    # Handshake message
                    print(f"Bot connected: {data['bot_id']}")
                    print(f"Sample rate: {data['sample_rate']} Hz")
                else:
                    # Speaker state update
                    for speaker in data:
                        status = "speaking" if speaker["isSpeaking"] else "silent"
                        print(f"{speaker['name']}: {status}")

            elif isinstance(message, bytes):
                # Binary message - raw Int16 PCM audio
                audio = np.frombuffer(message, dtype=np.int16)
                print(f"Audio chunk: {len(audio)} samples, "
                      f"duration: {len(audio) / 24000 * 1000:.0f}ms")

                # Process the audio (e.g., feed to STT, analyze, store)
                # audio is a numpy array of signed 16-bit integers

    async def main():
        async with websockets.serve(handle_stream, "0.0.0.0", 8765):
            print("WebSocket server running on ws://0.0.0.0:8765")
            await asyncio.Future()  # Run forever

    asyncio.run(main())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const { WebSocketServer } = require("ws");

    const wss = new WebSocketServer({ port: 8765 });

    wss.on("connection", (ws) => {
      console.log("Bot connected");

      ws.on("message", (message, isBinary) => {
        if (!isBinary) {
          // JSON message - either handshake or speaker state
          const data = JSON.parse(message.toString());

          if (data.protocol_version) {
            // Handshake message
            console.log(`Bot ID: ${data.bot_id}`);
            console.log(`Sample rate: ${data.sample_rate} Hz`);
          } else {
            // Speaker state update
            data.forEach((speaker) => {
              const status = speaker.isSpeaking ? "speaking" : "silent";
              console.log(`${speaker.name}: ${status}`);
            });
          }
        } else {
          // Binary message - raw Int16 PCM audio
          const audio = new Int16Array(
            message.buffer,
            message.byteOffset,
            message.byteLength / 2
          );
          console.log(
            `Audio chunk: ${audio.length} samples, ` +
            `duration: ${(audio.length / 24000) * 1000}ms`
          );

          // Process the audio (e.g., feed to STT, analyze, store)
        }
      });

      ws.on("close", () => console.log("Bot disconnected"));
    });

    console.log("WebSocket server running on ws://0.0.0.0:8765");
    ```
  </Tab>
</Tabs>

### WebSocket Server (Bidirectional)

For a bidirectional setup where you receive audio, process it, and send audio back:

<Tabs items={['Python', 'JavaScript']}>
  <Tab value="Python">
    ```python
    import asyncio
    import json
    import numpy as np
    import websockets

    SAMPLE_RATE = 24000

    async def handle_bidirectional(websocket):
        async for message in websocket:
            if isinstance(message, str):
                data = json.loads(message)
                if "protocol_version" in data:
                    print(f"Bot connected: {data['bot_id']}")
                    continue
                # Speaker state update
                for speaker in data:
                    if speaker["isSpeaking"]:
                        print(f"Now speaking: {speaker['name']}")
                continue

            # Binary audio from the meeting
            audio_in = np.frombuffer(message, dtype=np.int16)

            # --- Your processing pipeline here ---
            # Example: speech-to-text → LLM → text-to-speech
            # audio_out = your_pipeline(audio_in)

            # Send audio back into the meeting (Int16 PCM)
            # await websocket.send(audio_out.tobytes())

    async def main():
        async with websockets.serve(handle_bidirectional, "0.0.0.0", 8765):
            print("Bidirectional WebSocket server on ws://0.0.0.0:8765")
            await asyncio.Future()

    asyncio.run(main())
    ```
  </Tab>
  <Tab value="JavaScript">
    ```javascript
    const { WebSocketServer } = require("ws");

    const SAMPLE_RATE = 24000;
    const wss = new WebSocketServer({ port: 8765 });

    wss.on("connection", (ws) => {
      console.log("Bot connected");

      ws.on("message", (message, isBinary) => {
        if (!isBinary) {
          const data = JSON.parse(message.toString());
          if (data.protocol_version) {
            console.log(`Bot ID: ${data.bot_id}`);
            return;
          }
          // Speaker state update
          data.forEach((s) => {
            if (s.isSpeaking) console.log(`Now speaking: ${s.name}`);
          });
          return;
        }

        // Binary audio from the meeting
        const audioIn = new Int16Array(
          message.buffer,
          message.byteOffset,
          message.byteLength / 2
        );

        // --- Your processing pipeline here ---
        // Example: speech-to-text → LLM → text-to-speech
        // const audioOut = yourPipeline(audioIn);

        // Send audio back into the meeting (Int16 PCM)
        // ws.send(Buffer.from(audioOut.buffer));
      });

      ws.on("close", () => console.log("Bot disconnected"));
    });

    console.log("Bidirectional WebSocket server on ws://0.0.0.0:8765");
    ```
  </Tab>
</Tabs>

## Combining Streaming with Recording and Transcription

Streaming works independently from recording and transcription. You can enable all three at once:

```json
{
  "meeting_url": "https://meet.google.com/abc-defg-hij",
  "bot_name": "Full-Featured Bot",
  "recording_mode": "speaker_view",
  "transcription_enabled": true,
  "transcription_config": {
    "provider": "gladia"
  },
  "streaming_enabled": true,
  "streaming_config": {
    "output_url": "wss://your-server.com/audio-stream",
    "input_url": null,
    "audio_frequency": 24000
  }
}
```

The recording, transcription, and streaming pipelines operate independently - enabling streaming does not affect recording quality or transcription accuracy.

## Error Handling

Currently, we don't give any feedback on errors with the websocket connection or invalid message formats. We plan to improve this in the future.

**Troubleshooting:**

- Verify your WebSocket server is running and accessible from the internet
- Ensure the URL uses `wss://` for secure WebSocket connections
- Check that your server accepts WebSocket upgrade requests
- Verify there are no firewall rules blocking the connection

### Connection Drops

If the WebSocket connection drops during a meeting, the bot will automatically attempt to reconnect with exponential backoff. Audio chunks during the disconnection period are lost and not buffered.

Your server should handle reconnection gracefully - when the bot reconnects, it sends a fresh handshake message.

## Best Practices

1. **Use `wss://` endpoints**: We recommend using secure WebSocket connections with valid TLS certificates.
2. **Handle reconnections**: Your server should accept new handshake messages at any time, as the bot reconnects automatically on connection drops.
3. **Process audio asynchronously**: Audio chunks arrive every 100ms. Ensure your processing pipeline can keep up to avoid backpressure.
4. **Match sample rates**: When sending audio back (input streaming), always use the same sample rate configured in `audio_frequency`. Mismatched rates cause distorted audio.
5. **Distinguish message types**: Use the WebSocket message type to differentiate - **binary** for audio, **text** for JSON (handshake and speaker state).
6. **Keep connections alive**: The bot expects the WebSocket connection to remain open. Avoid closing the connection from your server while the meeting is active.
7. **Monitor speaker state**: Use speaker state updates to know who is talking - this is useful for building real-time diarization or triggering AI responses to specific speakers.

## Frequently Asked Questions

<Accordions>
  <Accordion title="What audio format does the stream use?">
    The stream uses **raw signed 16-bit PCM audio** (mono). There are no headers or container formats - each binary WebSocket message is a sequence of Int16 samples. This is the same format used by most audio processing libraries and speech-to-text APIs.
  </Accordion>

  <Accordion title="Can I use streaming without recording?">
    Yes. Streaming and recording are independent features. You can set `recording_mode` to `"audio_only"` to minimize resource usage while still receiving the full audio stream in real time.
  </Accordion>

  <Accordion title="How do I distinguish audio messages from speaker state messages?">
    Check the WebSocket message type. **Binary** messages are audio chunks (raw PCM data). **Text** messages are JSON - either a handshake (contains `protocol_version`) or a speaker state update (a JSON array of speaker objects).
  </Accordion>

  <Accordion title="What happens if my WebSocket server goes down during a meeting?">
    The bot automatically reconnects with exponential backoff (1s → 2s → 4s → ... up to 60s). Audio during the disconnection is dropped. When the connection is re-established, the bot sends a new handshake message and resumes streaming. The recording (if enabled) is not affected by streaming connection issues.
  </Accordion>

  <Accordion title="Can I change the chunk size?">
    No. Audio chunks are fixed at 100ms intervals. This provides a good balance between latency and overhead. If your use case requires different buffering, implement it on your server side.
  </Accordion>

  <Accordion title="Which sample rate should I choose?">
    - **16,000 Hz**: Lowest bandwidth. Sufficient for basic speech recognition. Good for constrained environments.
    - **24,000 Hz** (default): Good balance of quality and bandwidth. Works well with most speech-to-text APIs.
    - **32,000 Hz**: Higher fidelity. Useful if your processing pipeline benefits from more audio detail.
    - **48,000 Hz**: Studio quality. Highest bandwidth usage. Use only if your pipeline specifically requires it.

    Most speech-to-text services (Deepgram, AssemblyAI, Whisper) work well with 16-24kHz audio, so the default of 24kHz is recommended for most use cases.
  </Accordion>

  <Accordion title="Is the audio mixed or per-speaker?">
    The streamed audio is **mixed** - all participants' audio is combined into a single mono stream. To identify who is speaking, use the **speaker state updates** sent alongside the audio. If you need per-speaker audio, you can use the speaker state timestamps to segment the mixed audio by speaker. Note that speaker timestamps are in **milliseconds**; compute your audio timeline in the same unit (see the handshake `offset` documentation).
  </Accordion>

  <Accordion title="Can I use the same WebSocket URL for input and output?">
    Yes. When `input_url` and `output_url` are the same, the bot uses a single bidirectional WebSocket connection. Your server receives audio and speaker state on the same connection, and can send audio back on the same connection. This is the simplest setup for bidirectional use cases.
  </Accordion>

  <Accordion title="What latency can I expect?">
    Audio chunks are sent every 100ms. Combined with WebSocket transport overhead, expect approximately 100-200ms of latency from when audio is captured in the meeting to when it arrives at your server. For bidirectional use cases, the round-trip latency (meeting → your server → back to meeting) depends primarily on your processing pipeline speed.
  </Accordion>

  <Accordion title="Does streaming work on all meeting platforms?">
    Yes. Streaming works on Google Meet, Microsoft Teams, and Zoom. The WebSocket protocol and audio format are identical across all platforms - your server implementation does not need to be platform-aware.
  </Accordion>

  <Accordion title="Can I update the streaming configuration after the bot is created?">
    Streaming configuration is set when creating the bot and cannot be changed while the bot is running. To use different streaming settings, create a new bot with the desired configuration.
  </Accordion>

  <Accordion title="Does the bot buffer audio if my server is slow to process?">
    No. Audio chunks are sent in real time and are not buffered. If your server cannot keep up with the 100ms chunk interval, chunks may queue up at the WebSocket layer. Ensure your processing pipeline can handle the incoming data rate to avoid growing memory usage or dropped frames.
  </Accordion>

  <Accordion title="How much bandwidth does streaming use?">
    Bandwidth depends on the sample rate:

    - **16,000 Hz**: ~32 KB/s (256 kbps)
    - **24,000 Hz**: ~48 KB/s (384 kbps)
    - **32,000 Hz**: ~64 KB/s (512 kbps)
    - **48,000 Hz**: ~96 KB/s (768 kbps)

    These are approximate values for the raw audio stream (mono, 16-bit PCM). Actual bandwidth is slightly higher due to WebSocket framing overhead.
  </Accordion>
</Accordions>

## Next Steps

- [Send a Bot](/docs/api-v2/getting-started/sending-a-bot) to get started with the API
- Set up [Webhooks](/docs/api-v2/webhooks) to receive bot status notifications
- Explore [Speaking Bots](/docs/speaking-bots) for a ready-made AI meeting agent framework
- Check the [API Reference](/docs/api-v2/reference) for complete parameter documentation


---

## Transcription

Complete guide to transcription features, custom parameters, and BYOK

### Source: ./content/docs/api-v2/transcription.mdx


Meeting BaaS v2 provides powerful transcription capabilities with support for custom parameters, multiple providers, and Bring Your Own Key (BYOK) options.

## Overview

Transcription in v2 offers:

- **Multiple Providers**: Choose from Gladia (default), Deepgram, AssemblyAI, Speechmatics, and Soniox — plus ElevenLabs for real-time streaming
- **BYOK Support**: Use your own transcription provider API keys to save on token costs
- **Custom Parameters**: Configure LLM summaries, translation, language detection, and more
- **Raw & Processed Output**: Access both raw provider responses and standardized transcriptions
- **Transcription IDs**: Track transcription jobs for BYOK users

## Enabling Transcription

To enable transcription for a bot, include `transcription_config` in your bot creation request:

```json
{
  "meeting_url": "https://meet.google.com/...",
  "bot_name": "AI Notetaker",
  "transcription_enabled": true,
  "transcription_config": {
    "provider": "gladia",
    "api_key": null,
    "custom_params": null
  }
}
```

### Basic Configuration

**Required Fields:**
- `transcription_enabled`: Set to `true` to enable transcription
- `transcription_config.provider`: One of `"gladia"` (default), `"deepgram"`, `"assemblyai"`, `"speechmatics"`, or `"soniox"`.

**Optional Fields:**
- `transcription_config.api_key`: Your transcription provider API key (for BYOK - see below)
- `transcription_config.custom_params`: Custom parameters for advanced features (see below)

## Transcription Providers

Select a provider via the `provider` field in `transcription_config` (batch) or `streaming_config.transcription` (real-time streaming).

### Batch Transcription

- **Gladia** (default) — high-accuracy transcription with speaker diarization, multi-language support, and advanced features (summarization, translation, etc.)
- **Deepgram**
- **AssemblyAI**
- **Speechmatics**
- **Soniox**

### Real-Time Streaming

In addition to all of the batch providers above, real-time streaming transcription also supports:

- **ElevenLabs**

<Callout type="warn">
  Batch and real-time streaming use **different provider APIs with different `custom_params` shapes**. The parameters documented on this page apply to **batch** transcription (e.g. Gladia's [pre-recorded API](https://docs.gladia.io/api-reference/v2/pre-recorded/init)). For `streaming_config.transcription.custom_params`, use the provider's **live API** shape instead (e.g. Gladia's [live API](https://docs.gladia.io/api-reference/v2/live/init), where translation is nested under `realtime_processing`) - see [Streaming: Custom Parameters](/docs/api-v2/streaming#custom-parameters-live-vs-batch).
</Callout>

## Bring Your Own Key (BYOK)

Using your own transcription provider API key can significantly reduce token costs. When you provide your own key:

- **Token Savings**: Transcription tokens are reduced from 0.25 tokens/hour to 0.05 tokens/hour
- **Provider Billing**: You're billed directly by the transcription provider
- **Full Control**: Manage your own provider account and usage

### Requirements

BYOK transcription is available on **Pro plans and above**. Pay-as-you-go plans use the platform's transcription keys.

### Setting Up BYOK

1. **Get Your API Key**: Obtain an API key from your transcription provider (e.g., Gladia)
2. **Include in Request**: Add the API key to `transcription_config.api_key`:

```json
{
  "transcription_enabled": true,
  "transcription_config": {
    "provider": "gladia",
    "api_key": "your-gladia-api-key-here",
    "custom_params": null
  }
}
```

3. **Track Jobs**: Use `transcription_ids` in bot details and webhooks to track your provider jobs

## Custom Parameters

v2 supports advanced transcription features through custom parameters. These are provider-specific options that enhance transcription capabilities.

For complete documentation on all available custom parameters, see the [Gladia API Reference](https://docs.gladia.io/api-reference/v2/pre-recorded/init). These shapes apply to **batch** transcription only - for real-time streaming, see [Streaming: Custom Parameters](/docs/api-v2/streaming#custom-parameters-live-vs-batch).

### Available Custom Parameters

#### Summarization

Generate AI-powered meeting summaries:

```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_params": {
      "summarization": true,
      "summarization_config": {
        "type": "general"  // or "bullet_points", "concise"
      }
    }
  }
}
```

**Summary Types:**
- `general`: General meeting summary
- `bullet_points`: Bullet-point format
- `concise`: Concise summary

#### Translation

Translate transcriptions to multiple languages:

```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_params": {
      "translation": true,
      "translation_config": {
        "target_languages": ["es", "fr", "de"],
        "model": "enhanced",  // or "base"
        "match_original_utterances": true,
        "lipsync": true,
        "context_adaptation": true
      }
    }
  }
}
```

**Translation Options:**
- `target_languages`: Array of ISO 639-1 language codes (e.g., `["es", "fr"]`)
- `model`: `"base"` (default) or `"enhanced"` for better quality
- `match_original_utterances`: Match translated utterances to original timing
- `lipsync`: Enable lip-sync for video
- `context_adaptation`: Adapt translation to context

#### Language Detection

Force specific languages or enable automatic detection:

```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_params": {
      "language_config": {
        "languages": ["en", "es"],  // Force specific languages
        "detect_language": true  // Enable automatic detection
      }
    }
  }
}
```

#### Subtitles

Generate subtitles in multiple formats:

```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_params": {
      "subtitles": true,
      "subtitles_config": {
        "formats": ["srt", "vtt"],
        "minimum_duration": 0.5,
        "maximum_duration": 5,
        "maximum_characters_per_row": 42,
        "maximum_rows_per_caption": 2,
        "style": "default"  // or "compliance"
      }
    }
  }
}
```

#### Custom Vocabulary

Improve accuracy for domain-specific terms:

```json
{
  "transcription_config": {
    "provider": "gladia",
    "custom_params": {
      "custom_vocabulary": [
        "MeetingBaaS",
        "API",
        "webhook"
      ],
      "custom_vocabulary_config": {
        "vocabulary": [
          {
            "value": "MeetingBaaS",
            "intensity": 0.8,
            "pronunciations": ["meeting-baas", "meeting-bass"]
          }
        ],
        "default_intensity": 0.7
      }
    }
  }
}
```

#### Additional Features

Other available custom parameters:

- **Moderation**: Content moderation and filtering
- **Named Entity Recognition**: Extract names, organizations, locations
- **Sentiment Analysis**: Analyze sentiment of utterances
- **Chapterization**: Automatically create meeting chapters
- **Name Consistency**: Maintain consistent speaker names
- **Custom Spelling**: Custom spelling dictionary
- **Structured Data Extraction**: Extract structured data using class definitions
- **Audio to LLM**: Apply LLM prompts to transcription output
- **Punctuation Enhanced**: Enhanced punctuation accuracy

For complete documentation on all custom parameters and their configuration options, see the [Gladia API Reference](https://docs.gladia.io/api-reference/v2/pre-recorded/init). You can also check the [Meeting BaaS API Reference](/docs/api-v2/reference) for our API schema.

## Transcription Output

v2 provides two types of transcription files:

### Raw Transcription (`raw_transcription.json`)

Contains the complete, unmodified response from the transcription provider:

- **Includes**: All custom parameters (LLM summaries, translations, metadata)
- **Format**: Provider-specific structure
- **Use Case**: Access advanced features like summaries, translations, custom metadata
- **Note**: Presented as an array without time duration offsets or speaker diarization. Best used alongside `output_transcription.json`.

**Example Structure:**
```json
{
  "bot_id": "uuid",
  "transcriptions": [
    {
      "transcription": {
        "utterances": [...],
        "summary": "Meeting discussed Q4 goals...",
        "languages": ["en", "es"],
        "metadata": {...}
      }
    }
  ]
}
```

### Output Transcription (`output_transcription.json`)

Standardized format across all providers:

- **Format**: Consistent structure regardless of provider
- **Features**: 
  - Speaker diarization with participant names
  - Timestamps adjusted for multi-chunk recordings
  - Standardized utterance format
- **Use Case**: General transcription processing and display

**Example Structure:**
```json
{
  "result": {
    "utterances": [
      {
        "start": 0.5,
        "end": 2.1,
        "text": "Hello everyone",
        "speaker": "John Doe",
        "language": "en"
      }
    ]
  }
}
```

## Accessing Transcriptions

Transcriptions are available via presigned S3 URLs in:

1. **Bot Details** (`GET /v2/bots/:bot_id`): Artifacts array includes transcription URLs
2. **Webhooks** (`bot.completed`): Transcription URLs in webhook payload
3. **Callbacks**: Same URLs as webhooks

### Presigned URLs

- **Validity**: 4 hours from generation
- **Security**: Time-limited access to transcription files
- **Download**: Fetch and store transcriptions promptly

**Example Webhook Payload:**
```json
{
  "event": "bot.completed",
  "data": {
    "bot_id": "uuid",
    "raw_transcription": "https://s3.amazonaws.com/.../raw_transcription.json",
    "transcription": "https://s3.amazonaws.com/.../output_transcription.json",
    "transcription_ids": ["gladia-job-12345"],
    "transcription_provider": "gladia"
  }
}
```

## Transcription IDs

For BYOK users, `transcription_ids` provides an array of provider job IDs:

- **Purpose**: Track your own transcription jobs with the provider
- **Error Correlation**: Match transcription errors to specific provider job IDs
- **Multi-Chunk Support**: Each audio chunk gets its own provider ID
- **Available In**: Bot details and webhook payloads

**Example:**
```json
{
  "transcription_ids": ["gladia-job-12345", "gladia-job-12346"],
  "transcription_provider": "gladia"
}
```

## Token Consumption

Transcription token consumption depends on whether you use BYOK:

### With Platform Key (Default)
- **Recording**: 1 token/hour
- **Transcription**: 0.25 tokens/hour
- **Total**: ~1.25 tokens/hour

### With BYOK
- **Recording**: 1 token/hour
- **BYOK Transcription**: 0.05 tokens/hour
- **Total**: ~1.05 tokens/hour

**Note**: Custom parameters (summarization, translation, etc.) may incur additional costs from the transcription provider when using BYOK. Check your provider's pricing.

## Error Handling

If transcription fails:

- **Error Code**: `TRANSCRIPTION_FAILED` in bot status
- **Token Charging**: Recording and streaming tokens are charged, but transcription tokens are not
- **Retry**: Use the re-transcribe endpoint to retry transcription
- **Webhook**: `bot.failed` webhook includes error details

See [Error Codes](/docs/api-v2/error-codes) for complete error information.

## Best Practices

1. **Use BYOK for Cost Savings**: If you have high transcription volume, BYOK can significantly reduce costs
2. **Download Promptly**: Presigned URLs expire after 4 hours - download transcriptions quickly
3. **Store Long-Term**: If you need transcriptions long-term, download and store them in your own storage
4. **Use Raw Transcription**: Access LLM summaries, translations, and custom features from raw transcription
5. **Track Transcription IDs**: For BYOK users, use `transcription_ids` to correlate with provider jobs
6. **Handle Errors**: Implement retry logic for transcription failures

## Examples

### Basic Transcription

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots" \
  -H "x-meeting-baas-api-key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "Notetaker",
    "transcription_enabled": true,
    "transcription_config": {
      "provider": "gladia"
    }
  }'
```

### BYOK with Summarization

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots" \
  -H "x-meeting-baas-api-key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "AI Notetaker",
    "transcription_enabled": true,
    "transcription_config": {
      "provider": "gladia",
      "api_key": "your-gladia-api-key",
      "custom_params": {
        "summarization": true,
        "summarization_config": {
          "type": "bullet_points"
        }
      }
    }
  }'
```

### Multi-Language Translation

```bash
curl -X POST "https://api.meetingbaas.com/v2/bots" \
  -H "x-meeting-baas-api-key: YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "meeting_url": "https://meet.google.com/abc-defg-hij",
    "bot_name": "Multilingual Notetaker",
    "transcription_enabled": true,
    "transcription_config": {
      "provider": "gladia",
      "custom_params": {
        "translation": true,
        "translation_config": {
          "target_languages": ["es", "fr", "de"],
          "model": "enhanced"
        },
        "language_config": {
          "detect_language": true
        }
      }
    }
  }'
```

## Next Steps

- Learn about [Getting the Data](/docs/api-v2/getting-started/getting-the-data) to access transcriptions
- Set up [Webhooks](/docs/api-v2/webhooks) to receive transcription URLs automatically
- Check the [API Reference](/docs/api-v2/reference) for complete parameter documentation



---

## Versioning

What an API v2 version number means, what we count as a breaking change, and how changes reach you.

### Source: ./content/docs/api-v2/versioning.mdx


The v2 API is versioned as `v2.MINOR.PATCH`. The `/v2` in the URL is the major version and is what your integration targets; it does not change between releases. The minor and patch numbers identify individual releases and are what the [release notes](/api-v2/releases) are organised by.

## What a release number means

- **Patch** (`v2.6.15` → `v2.6.16`): fixes and behaviour improvements. Nothing you have to do.
- **Minor** (`v2.5.x` → `v2.6.0`): new capabilities, such as new endpoints, fields or webhook events. Existing calls keep working.
- **Major** (`v1` → `v2`): a new API surface with its own base path. The previous major keeps running while you migrate; see the [migration guide](/docs/api-v2/migration-guide).

## Changes we consider compatible

Your integration should tolerate these without a code change; they can appear in any release:

- New endpoints, and new optional request parameters or body fields
- New fields in responses and webhook payloads
- New values in enumerations such as bot status codes, error codes and webhook event types
- New webhook events (your handler should ignore events it does not recognise)
- Changes to the order of fields in a JSON object
- More specific error messages behind an unchanged HTTP status and error code

## Changes we consider breaking

- Removing or renaming an endpoint, request parameter, response field or webhook event
- Changing a field's type, format or meaning
- Making an optional parameter required, or tightening validation so that previously accepted requests are rejected
- Changing the HTTP status or error code returned for an existing condition
- Changing authentication or rate-limiting rules in a way that rejects previously valid traffic

Every release carries a **Breaking Changes** section in its notes. When it is not "None", the entry says what changed, who is affected and what to do, and the release is flagged on the [releases timeline](/api-v2/releases).

## Deprecations

When something is going away, it is announced under **Deprecations** in the release notes of the version that deprecates it, together with the replacement to use. The deprecated behaviour keeps working until the release that removes it, which lists the removal under Breaking Changes.

## Staying informed

- The [releases page](/api-v2/releases) reads the release notes straight from GitHub, so it reflects a new version within minutes of it shipping.
- The [API reference](/docs/api-v2/reference) and the [OpenAPI specification](https://api.meetingbaas.com/v2/openapi.json) always describe the currently deployed version.
- The [TypeScript SDK](/docs/typescript-sdk) is versioned independently of the API; SDK releases follow API releases that add or change surface.


---

## Webhooks

Complete guide to webhooks in Meeting BaaS v2

### Source: ./content/docs/api-v2/webhooks.mdx


Webhooks allow you to receive real-time notifications about bot and calendar events. Instead of polling the API, you can configure webhook endpoints that will receive HTTP POST requests when events occur.

## Overview

Meeting BaaS v2 uses [SVIX](https://www.svix.com/) for webhook delivery, ensuring reliable delivery with retries and delivery status tracking.

## Webhook Configuration

Webhooks are configured at the account level. You can set up webhook endpoints in your account settings to receive notifications for all bot and calendar events.

## Callbacks vs Webhooks

Meeting BaaS v2 supports two notification mechanisms:

1. **Webhooks** (Account-level): Configured in your account settings, sent via SVIX. All events for all bots are sent to your configured webhook endpoints.

2. **Callbacks** (Bot-specific): Configured per-bot when creating a bot using the `callback_config` parameter. Callbacks are direct HTTP requests (POST or PUT) sent to your specified URL when that specific bot completes or fails.

**Key Differences:**

- **Webhooks**: Account-level, sent via SVIX with signature verification, all events
- **Callbacks**: Bot-specific, direct HTTP requests, only for bot completion/failure events

You can use both webhooks and callbacks together - they serve different purposes and complement each other.

## Webhook Security

All webhooks are signed using SVIX's signature verification. The signature is included in the `svix-id`, `svix-timestamp`, and `svix-signature` headers.

To verify webhooks, use SVIX's verification libraries or verify the signature manually using your webhook signing secret.

## Bot Webhooks

### `bot.status_change`

Triggered whenever a bot's status changes (e.g., from `queued` to `joining_call`, from `joining_call` to `in_call_recording`, etc.).

**Use Cases:**

- Track bot progress in real-time
- Update UI to show current bot state
- Trigger actions based on status changes
- Monitor bot lifecycle

**Payload:**

```json
{
  "event": "bot.status_change",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_id": "789e0123-e45b-67c8-d901-234567890abc",
    "status": {
      "code": "in_call_recording",
      "created_at": "2025-01-15T10:30:00Z",
      "start_time": 1736941800
    },
    "extra": {
      "customer_id": "12345"
    }
  }
}
```

**Status object fields:**

- `code`: The status code (see list below)
- `created_at`: ISO 8601 timestamp when this status change occurred
- `start_time` *(optional)*: Unix timestamp in seconds when recording started. Only present on `in_call_recording`
- `error_message` *(optional)*: Human-readable description of the failure. Present on `recording_failed` and `meeting_error`, and may appear on other error states

**Status Codes**

The `status.code` field can contain any of the values below, grouped here by where they occur in the bot's lifecycle.

*Lifecycle*:

- `queued`: Bot is queued and waiting to join
- `pickup_delayed`: The bot has stayed in the `queued` status longer than the expected pickup window. **No action is required on your end** — this is informational. The bot may still proceed normally to `joining_call`, and our team is automatically notified to investigate persistent occurrences
- `transcribing`: Bot has exited and transcription is in progress
- `completed`: Bot has finished successfully (terminal state)
- `failed`: Bot has failed (terminal state)

*In-call progress*:

- `joining_call`: Bot is attempting to join the meeting
- `in_waiting_room`: Bot is in the meeting's waiting room / lobby
- `in_waiting_for_host`: Bot is waiting for the host to start or admit it (Zoom only)
- `in_call_not_recording`: Bot has joined the call but recording has not yet started
- `in_call_recording`: Bot is in the meeting and recording. The payload includes `start_time`
- `recording_paused`: Recording has been paused (e.g., via the pause-recording endpoint)
- `recording_resumed`: Recording has resumed after a pause
- `call_ended`: Bot has left the meeting
- `recording_succeeded`: Recording finished and artifacts were captured successfully
- `recording_failed`: Recording could not be produced. The payload includes `error_message`

*Intermediary signals* (Google Meet / Microsoft Teams) — these indicate *why* a recording is about to fail, and are followed by a `recording_failed` status and, ultimately, a `bot.failed` webhook:

- `api_request_stop`: Bot was stopped via the [leave-bot endpoint](/docs/api-v2/reference/bots/leaveBot)
- `bot_rejected`: Bot was denied entry to the meeting (e.g., host rejected the join request)
- `bot_removed`: Bot was removed from the meeting by a participant after joining
- `bot_removed_too_early`: Bot was removed before recording could start
- `waiting_room_timeout`: Bot timed out waiting to be admitted from the waiting room
- `invalid_meeting_url`: The meeting URL was invalid or could not be opened
- `meeting_error`: A general meeting-related error occurred. The payload includes `error_message`

<Callout type="info">
If you only care about terminal outcomes, watch for `completed` and `failed` (or subscribe to the `bot.completed` and `bot.failed` webhooks instead). The other codes are useful for live progress tracking but are not required reading.
</Callout>

### `bot.completed`

Triggered when a bot successfully completes recording and processing.

**Use Cases:**

- Download meeting recordings automatically
- Process transcriptions
- Trigger post-meeting workflows
- Update meeting records in your system

**Payload:**

```json
{
  "event": "bot.completed",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_id": "789e0123-e45b-67c8-d901-234567890abc",
    "transcription": "https://s3.amazonaws.com/.../transcription.json",
    "mp4": "https://s3.amazonaws.com/.../video.mp4",
    "audio": "https://s3.amazonaws.com/.../audio.mp3",
    "diarization": "https://s3.amazonaws.com/.../diarization.jsonl",
    "chat_messages": "https://s3.amazonaws.com/.../chat_messages.json",
    "duration_seconds": 3600,
    "participants": [...],
    "speakers": [...],
    "extra": {
      "customer_id": "12345"
    }
  }
}
```

**Note:** All artifact URLs (transcription, mp4, audio, diarization) are presigned S3 URLs valid for 4 hours. For detailed information about each artifact type, see the [Artifacts documentation](/docs/api-v2/artifacts).

### `bot.chat_message`

Triggered in real-time when a chat message is received in the meeting. This allows you to process chat messages as they happen, without waiting for the meeting to end.

**Use Cases:**

- Build real-time chat integrations
- Respond to participant questions or commands
- Log chat messages for compliance
- Trigger workflows based on chat content

**Payload:**

```json
{
  "event": "bot.chat_message",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_id": "789e0123-e45b-67c8-d901-234567890abc",
    "message_id": "spaces/XxM_aNTpzGkB/messages/1773539019302815",
    "sender_name": "John Doe",
    "sender_id": 2,
    "text": "Can we discuss the Q4 roadmap?",
    "sent_at": "2025-01-15T10:32:15Z"
  },
  "extra": {
    "customer_id": "12345"
  }
}
```

**Fields:**

- `message_id`: Unique identifier for the chat message (format varies by platform)
- `sender_name`: Display name of the message sender
- `sender_id`: Participant ID of the sender. May be `null` if the sender could not be resolved to a participant
- `text`: Text content of the chat message
- `sent_at`: ISO 8601 timestamp when this webhook was dispatched by the server (not when the message was sent in the meeting)

**Note:** The bot's own messages (sent via the [send chat message](/api-v2/reference/bots/sendChatMessage) endpoint) do not trigger this webhook — only messages from meeting participants are delivered. For a complete record of all chat messages (including bot-sent messages), use the `chat_messages` artifact available in the [bot.completed webhook](#botcompleted) and [bot details endpoint](/api-v2/reference/bots/getBotDetails). See the [Artifacts documentation](/api-v2/artifacts) for the artifact structure.

### `bot.failed`

Triggered when a bot fails to complete successfully.

**Use Cases:**

- Handle errors gracefully
- Retry bot creation if appropriate
- Log failures for analysis
- Notify users of failures

**Payload:**

```json
{
  "event": "bot.failed",
  "data": {
    "bot_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_id": "789e0123-e45b-67c8-d901-234567890abc",
    "error_code": "BOT_NOT_ACCEPTED",
    "error_message": "Bot was not accepted into the meeting",
    "extra": {
      "customer_id": "12345"
    }
  }
}
```

**Common Error Codes:**

- `BOT_NOT_ACCEPTED`: Bot was not accepted into the meeting
- `TIMEOUT_WAITING_TO_START`: Meeting didn't start within the timeout period
- `INSUFFICIENT_TOKENS`: Not enough tokens to create the bot
- `DAILY_BOT_CAP_REACHED`: Daily bot creation limit reached
- `INVALID_MEETING_PLATFORM`: Could not determine meeting platform from URL
- `TRANSCRIPTION_ERROR`: Error occurred during transcription

## Calendar Webhooks

### `calendar.connection_created`

Triggered when a new calendar connection is created.

**Use Cases:**

- Confirm calendar integration success
- Initialize calendar-specific workflows
- Track calendar connections

**Payload:**

```json
{
  "event": "calendar.connection_created",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "platform": "google",
    "account_email": "user@example.com",
    "calendar_name": "Primary"
  }
}
```

### `calendar.connection_updated`

Triggered when a calendar connection is updated (e.g., OAuth credentials refreshed).

**Use Cases:**

- Track credential updates
- Monitor connection health
- Update connection status in your system

**Payload:**

```json
{
  "event": "calendar.connection_updated",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "platform": "google",
    "status": "active"
  }
}
```

### `calendar.connection_deleted`

Triggered when a calendar connection is deleted.

**Use Cases:**

- Clean up calendar-related data
- Notify users of disconnection
- Update UI to reflect removal

**Payload:**

```json
{
  "event": "calendar.connection_deleted",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "platform": "google"
  }
}
```

### `calendar.connection_error`

Triggered when a calendar connection encounters an error (e.g., OAuth token refresh failed).

**Use Cases:**

- Alert users to connection issues
- Trigger automatic reconnection attempts
- Log errors for troubleshooting

**Payload:**

```json
{
  "event": "calendar.connection_error",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "platform": "google",
    "error": "OAuth token refresh failed",
    "status": "error"
  }
}
```

### `calendar.events_synced`

Triggered after a calendar sync operation completes (initial sync).

**Use Cases:**

- Confirm sync completion
- Process newly synced events
- Update event cache

**Payload:**

```json
{
  "event": "calendar.events_synced",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "events_synced": 42,
    "sync_type": "full"
  }
}
```

### `calendar.event_created`

Triggered when a new event is created in a connected calendar.

**Use Cases:**

- Automatically schedule bots for new events
- Update event calendars
- Trigger event-specific workflows

**Payload:**

```json
{
  "event": "calendar.event_created",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_type": "one_off",
    "series_id": "789e0123-e45b-67c8-d901-234567890abc",
    "series_bot_scheduled": false,
    "instances": [
      {
        "event_id": "abc123...",
        "title": "Team Meeting",
        "start_time": "2025-01-20T10:00:00Z",
        "end_time": "2025-01-20T11:00:00Z",
        "meeting_url": "https://meet.google.com/...",
        "bot_scheduled": false
      }
    ]
  }
}
```

### `calendar.event_updated`

Triggered when an existing event is updated in a connected calendar.

**Use Cases:**

- Update bot schedules if meeting time changes
- Sync event changes to your system
- Handle event modifications

**Payload:**

```json
{
  "event": "calendar.event_updated",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_type": "recurring",
    "series_id": "789e0123-e45b-67c8-d901-234567890abc",
    "series_bot_scheduled": true,
    "affected_instances": [
      {
        "event_id": "abc123...",
        "title": "Team Meeting",
        "start_time": "2025-01-20T10:00:00Z",
        "end_time": "2025-01-20T11:00:00Z",
        "meeting_url": "https://meet.google.com/...",
        "bot_scheduled": true
      }
    ]
  }
}
```

### `calendar.event_cancelled`

Triggered when an event is cancelled in a connected calendar.

**Use Cases:**

- Cancel scheduled bots for cancelled events
- Update event status
- Clean up event-related data

**Payload:**

```json
{
  "event": "calendar.event_cancelled",
  "data": {
    "calendar_id": "123e4567-e89b-12d3-a456-426614174000",
    "event_type": "one_off",
    "series_id": "789e0123-e45b-67c8-d901-234567890abc",
    "series_bot_scheduled": false,
    "cancelled_instances": [
      {
        "event_id": "abc123...",
        "title": "Team Meeting",
        "start_time": "2025-01-20T10:00:00Z"
      }
    ]
  }
}
```

## Webhook Delivery

### Retry Schedule

Failed webhook deliveries are automatically retried with increasing delays:

| Attempt | Delay | Cumulative Time |
|---------|-------|-----------------|
| 1 (initial) | — | 0s |
| 2 | 5 seconds | ~5s |
| 3 | 10 seconds | ~15s |
| 4 | 5 minutes | ~5 min |
| 5 | 15 minutes | ~20 min |
| 6 | 30 minutes | ~50 min |
| 7 | 2 hours | ~3 hours |

All retries complete within approximately 3 hours. This is intentional — `bot.completed` webhooks include signed download URLs (for video, audio, transcription) that are **valid for 4 hours**. Keeping retries within this window ensures that URLs in the payload remain usable.

A small amount of random jitter (±20%) is added to each retry delay to prevent thundering herd issues.

### Timeouts and Overload Protection

- **Successful acknowledgement**: Only HTTP `2xx` responses are treated as successful delivery. Any other status code — including `3xx` redirects, `4xx` client errors, and `5xx` server errors — is considered a failure and will be retried. Failed deliveries contribute to the retry schedule and, over time, to the [auto-disable](#auto-disable) behavior.
- **Request timeout**: Your endpoint must respond within 30 seconds. Requests that exceed this limit are treated as failures and retried.
- **Overload penalty**: If your endpoint returns a `429 Too Many Requests` status or times out, a minimum 60-second delay is applied before the next retry, regardless of the scheduled delay.

### Idempotency and Ordering

- **Idempotency**: Webhooks may be delivered multiple times — ensure your handler is idempotent
- **Ordering**: Webhooks are generally delivered in order, but network issues or retries may cause out-of-order delivery

### Endpoint Auto-Disable <span id="auto-disable" />

If your webhook endpoint fails continuously for an extended period, it will be automatically disabled to prevent unnecessary retry traffic:

1. **After all retry attempts fail** for a message, a `webhook_delivery_exhausted` operational alert is emitted (if you have [alert rules](/docs/api-v2/alerts) configured for this type)
2. **After 5 days of continuous failure** (no successful delivery across any message), the endpoint is automatically disabled
3. **When auto-disabled**, the team owner receives an email notification with the endpoint details and common failure causes
4. **Your endpoint status** is updated in the dashboard — you'll see it marked as disabled
5. **No new deliveries** are attempted to a disabled endpoint until you manually re-enable it from the dashboard

<Callout type="warn">
Once an endpoint is auto-disabled, all subsequent webhook messages are silently dropped. Configure a **Webhook Delivery Exhausted** alert rule to get notified per-message as retries fail, well before the 5-day auto-disable threshold. See [Alerts](/docs/api-v2/alerts) for setup instructions.
</Callout>

A single successful delivery at any point resets the failure clock — the 5-day timer only applies to endpoints that fail every delivery attempt without any success.

## Testing Webhooks

You can test your webhook endpoint using tools like:

- [ngrok](https://ngrok.com/) for local development
- [webhook.site](https://webhook.site/) or [webhook.cool](https://webhook.cool) for testing
- [SVIX CLI](https://www.svix.com/docs/cli/) for local testing

## Callbacks

Callbacks are bot-specific HTTP requests sent directly to a URL you provide when creating a bot. Unlike webhooks (which are account-level and sent via SVIX), callbacks are:

- **Bot-specific**: Configured per-bot using `callback_config` when creating a bot
- **Direct HTTP**: Sent directly to your URL (not via SVIX)
- **Limited events**: Only sent for `bot.completed` and `bot.failed` events
- **Same payload**: Uses the same payload structure as webhooks

### Configuring Callbacks

When creating a bot, include the `callback_config` in your request:

```json
{
  "bot_name": "My Bot",
  "meeting_url": "https://meet.google.com/...",
  "callback_enabled": true,
  "callback_config": {
    "url": "https://your-server.com/webhook",
    "method": "POST",
    "secret": "your-secret-key"
  }
}
```

### Callback Security

If you provide a `secret` in `callback_config`, it will be included in the `x-mb-secret` header of all callback requests. Use this to verify that callbacks are coming from Meeting BaaS.

### Callback Delivery and Retries

Callbacks are delivered with automatic retries on failure:

| Attempt | Delay |
|---------|-------|
| 1 (initial) | — |
| 2 | 1 second |
| 3 | 5 seconds |
| 4 | 15 seconds |

- Only retries on **network errors** and **5xx server responses**
- Does **not** retry on **4xx client errors** (e.g., 400, 401, 403, 404)
- 30-second request timeout per attempt

If all 4 attempts fail, you can manually retry using the `POST /v2/bots/:bot_id/retry-callback` endpoint. This generates a fresh payload with new signed download URLs.

## Resending Webhooks

If a webhook delivery fails, you can resend it using the `POST /v2/bots/:bot_id/resend-webhook` endpoint.


---

