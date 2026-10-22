-- Smoke test for im_monitoring_operation persistence chain. Rolls back.
BEGIN;

INSERT INTO im_monitoring_operation (id, user_id, target_user_id, target_user_name, target_user_avatar, status, create_time, remark)
VALUES ('smoke-uuid-1', '1001', '2002', 'target-a', 'http://x/a.png', '1', now(), 'smoke');

-- mapper selectByUserId shape
SELECT id, user_id AS userId, target_user_id AS targetUserId,
       target_user_name AS targetUserName, target_user_avatar AS targetUserAvatar,
       status, create_time AS createTime, expire_time AS expireTime, remark
FROM im_monitoring_operation
WHERE user_id = '1001'
ORDER BY create_time DESC;

-- mapper countByUserIdAndTargetUserId shape
SELECT COUNT(1) AS cnt FROM im_monitoring_operation
WHERE user_id = '1001' AND target_user_id = '2002';

-- tenant column must be populated by default
SELECT tenant_id FROM im_monitoring_operation WHERE id = 'smoke-uuid-1';

-- expire_time NULL means long-lived; cleanup must not delete it
SELECT COUNT(1) AS should_be_0 FROM im_monitoring_operation
WHERE expire_time IS NOT NULL AND expire_time < now();

-- mapper deleteExpiredMonitors shape
DELETE FROM im_monitoring_operation WHERE expire_time IS NOT NULL AND expire_time < now();

-- unique constraint must reject duplicate pair in same tenant
DO $$
BEGIN
    INSERT INTO im_monitoring_operation (id, user_id, target_user_id, status, create_time)
    VALUES ('smoke-uuid-2', '1001', '2002', '1', now());
    RAISE EXCEPTION 'UNIQUE CONSTRAINT NOT ENFORCED';
EXCEPTION WHEN unique_violation THEN
    RAISE NOTICE 'unique constraint enforced as expected';
END
$$;

-- mapper deleteByUserIdAndTargetUserId shape
DELETE FROM im_monitoring_operation WHERE user_id = '1001' AND target_user_id = '2002';

ROLLBACK;
