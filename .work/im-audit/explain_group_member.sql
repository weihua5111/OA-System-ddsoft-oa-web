-- Verify that removing CAST() restores index usage on im_group_member.
-- Read-only; nothing is modified.
BEGIN;

EXPLAIN (COSTS OFF)
SELECT id, user_id FROM im_group_member WHERE user_id = 1 AND del_flag = '0';

EXPLAIN (COSTS OFF)
SELECT id, user_id FROM im_group_member
WHERE CAST(user_id AS VARCHAR) = CAST('1' AS VARCHAR);

ROLLBACK;
