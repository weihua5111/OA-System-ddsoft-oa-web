BEGIN;

INSERT INTO im_group_member
    (id, group_id, user_id, user_name, role, join_type, join_time, is_in_group, del_flag, create_time)
VALUES
    ('t1', 'g1', 100, 'zhangsan', 'owner',  'join', NOW(), '1', '0', NOW()),
    ('t2', 'g1', 200, 'lisi',     'member', 'join', NOW(), '1', '0', NOW());

\echo '--- selectByGroupId ---'
SELECT id, user_name, role, nickname, is_in_group, mute_end_time, unread_count
FROM im_group_member
WHERE group_id = 'g1' AND del_flag = '0' AND is_in_group = '1'
ORDER BY join_time ASC;

\echo '--- selectByGroupIdAndUserId ---'
SELECT user_name, role
FROM im_group_member
WHERE group_id = 'g1' AND CAST(user_id AS VARCHAR) = CAST('200' AS VARCHAR)
  AND del_flag = '0' AND is_in_group = '1'
LIMIT 1;

\echo '--- existsInGroup ---'
SELECT EXISTS(
    SELECT 1 FROM im_group_member
    WHERE group_id = 'g1' AND CAST(user_id AS VARCHAR) = CAST(100 AS VARCHAR)
      AND del_flag = '0' AND is_in_group = '1') AS exists_in_group;

\echo '--- countByGroupId ---'
SELECT COUNT(*) AS cnt FROM im_group_member
WHERE group_id = 'g1' AND del_flag = '0' AND is_in_group = '1';

\echo '--- updateMuteStatus (mute lisi 10y) ---'
UPDATE im_group_member SET mute_end_time = NOW() + INTERVAL '10 years', update_time = NOW()
WHERE group_id = 'g1' AND CAST(user_id AS VARCHAR) = CAST(200 AS VARCHAR) AND del_flag = '0';

\echo '--- quitGroup (lisi quits) ---'
UPDATE im_group_member SET is_in_group = '0', update_time = NOW()
WHERE group_id = 'g1' AND CAST(user_id AS VARCHAR) = CAST(200 AS VARCHAR) AND del_flag = '0';

\echo '--- count after quit (expect 1) ---'
SELECT COUNT(*) AS cnt FROM im_group_member
WHERE group_id = 'g1' AND del_flag = '0' AND is_in_group = '1';

ROLLBACK;
