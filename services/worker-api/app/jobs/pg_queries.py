"""SQL statements for `PostgresJobStore` (`video_jobs`, `video_transcripts`, `quests`)."""

INSERT_VIDEO_JOB = """
INSERT INTO video_jobs (
    id, user_id, roadmap_id, source_type, source_uri,
    url_hash, subject, status, progress, heartbeat_at
)
VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, now());
"""

UPSERT_TRANSCRIPT = """
INSERT INTO video_transcripts (job_id, user_id, transcript_md, segments_json)
VALUES (%s, %s, %s, %s::jsonb)
ON CONFLICT (job_id) DO UPDATE
    SET transcript_md = EXCLUDED.transcript_md,
        segments_json = EXCLUDED.segments_json;
"""

CLAIM_NEXT_JOB = """
SELECT j.*, EXISTS(SELECT 1 FROM video_transcripts t WHERE t.job_id = j.id) AS has_transcript
FROM video_jobs j
WHERE j.status = 'queued'
ORDER BY j.created_at ASC
FOR UPDATE OF j SKIP LOCKED
LIMIT 1;
"""

REAP_STALE_JOBS = """
UPDATE video_jobs
SET status = 'failed',
    error_message = 'Worker heartbeat timed out; reaped on startup',
    updated_at = now()
WHERE status IN ('transcribing', 'generating')
  AND heartbeat_at < now() - make_interval(secs => %s)
RETURNING roadmap_id;
"""

INSERT_QUEST = """
INSERT INTO quests (id, user_id, video_job_id, title, attribute, status, xp_reward)
VALUES (%s, %s, %s, %s, %s, 'pending', %s);
"""

INSERT_QUESTION = """
INSERT INTO questions (
    quest_id, user_id, question_type, prompt_md, options_json,
    diagram_mermaid, solution_md, expected_answer, tolerance,
    source_timestamp_sec, difficulty
)
VALUES (%s, %s, %s, %s, %s::jsonb, %s, %s, %s, %s, %s, %s);
"""
