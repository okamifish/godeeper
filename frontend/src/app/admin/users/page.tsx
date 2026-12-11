"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { MOCK_USERS } from "@/lib/admin-mock";
import { Icons } from "@/components/icons";
import { toast } from "sonner";
import {
  Avatar,
  EmptyState,
  PageHeader,
  SearchInput,
  SectionCard,
  SkeletonBlock,
  Toolbar,
} from "@/components/admin/ui";
import { formatDate, formatDateTime, formatNumber, initials } from "@/components/admin/format";
import { downloadCsv } from "@/components/admin/download";

interface AdminUser {
  id: string;
  email: string;
  displayName: string | null;
  createdAt: string;
  canvasCount?: number;
  nodeCount?: number;
  todayAiCalls?: number;
  lastActiveAt?: string | null;
}

const PAGE_SIZES = [10, 20, 50];

export default function AdminUsers() {
  const searchParams = useSearchParams();
  const isDemo = searchParams.get("demo") === "1";
  const initialQuery = searchParams.get("q") ?? "";

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setLoadError(null);

      if (isDemo) {
        setUsers(MOCK_USERS as AdminUser[]);
        setUpdatedAt(new Date());
        setLoading(false);
        return;
      }

      try {
        const data = await api.getAdminUsers();
        if (!active) return;
        setUsers(Array.isArray(data) ? (data as AdminUser[]) : []);
        setUpdatedAt(new Date());
      } catch {
        if (!active) return;
        setUsers([]);
        setLoadError("用户列表加载失败，请确认后端服务已启动且当前账号具备管理员权限。");
      } finally {
        if (active) setLoading(false);
      }
    });

    return () => {
      active = false;
    };
  }, [isDemo, reloadKey]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter((user) =>
      [user.email, user.displayName ?? ""].some((value) => value.toLowerCase().includes(q)),
    );
  }, [query, users]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleDelete = async (userId: string) => {
    if (isDemo) {
      setUsers((prev) => prev.filter((user) => user.id !== userId));
      return;
    }
    try {
      await api.deleteAdminUser(userId);
      setUsers((prev) => prev.filter((user) => user.id !== userId));
      toast.success("用户已删除");
    } catch {
      toast.error("删除失败，请稍后重试");
    }
  };

  const handleExport = () => {
    if (!filtered.length) return;
    const rows: string[][] = [
      ["用户 ID", "邮箱", "昵称", "画布数", "节点数", "今日调用", "最近活跃", "注册时间"],
      ...filtered.map((user) => [
        user.id,
        user.email,
        user.displayName ?? "",
        String(user.canvasCount ?? 0),
        String(user.nodeCount ?? 0),
        String(user.todayAiCalls ?? 0),
        user.lastActiveAt ? formatDateTime(user.lastActiveAt) : "",
        formatDate(user.createdAt),
      ]),
    ];
    downloadCsv(`godeeper-users-${Date.now()}.csv`, rows);
  };

  return (
    <div className="gd-stack">
      <PageHeader
        title="用户管理"
        description={updatedAt ? `最近更新 ${formatDateTime(updatedAt.toISOString())}` : "查看与清理账号"}
        actions={
          <button className="gd-btn" onClick={handleExport}>
            导出 CSV
          </button>
        }
      />

      <SectionCard>
        <Toolbar>
          <SearchInput
            value={query}
            onChange={(value) => { setQuery(value); setPage(1); }}
            placeholder="搜索邮箱或昵称"
          />
          <div className="gd-toolbar-spacer" />
          <select
            className="gd-select"
            value={pageSize}
            onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}
            aria-label="每页条数"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>{size} 条/页</option>
            ))}
          </select>
          <button className="gd-btn" onClick={() => setReloadKey((key) => key + 1)}>
            <Icons.refresh />
            刷新
          </button>
        </Toolbar>

        {loading ? (
          <div className="gd-stack">
            <SkeletonBlock height={56} />
            <SkeletonBlock height={56} />
            <SkeletonBlock height={56} />
          </div>
        ) : loadError ? (
          <EmptyState title="加载失败" description={loadError} />
        ) : visible.length === 0 ? (
          <EmptyState title="没有匹配的用户" description="换一个关键词试试。" />
        ) : (
          <div className="gd-table-wrap">
            <table className="gd-table">
              <thead>
                <tr>
                  <th>用户</th>
                  <th>画布</th>
                  <th>节点</th>
                  <th>今日调用</th>
                  <th>注册时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <div className="gd-user-cell">
                        <Avatar label={initials(user.email)} />
                        <div>
                          <div className="gd-user-name">{user.displayName || "未命名"}</div>
                          <div className="gd-user-email">{user.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>{formatNumber(user.canvasCount ?? 0)}</td>
                    <td>{formatNumber(user.nodeCount ?? 0)}</td>
                    <td>{formatNumber(user.todayAiCalls ?? 0)}</td>
                    <td>{formatDate(user.createdAt)}</td>
                    <td>
                      <button className="gd-btn danger sm" onClick={() => void handleDelete(user.id)}>
                        删除
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="gd-pagination">
          <span>共 {filtered.length} 人</span>
          <div className="gd-pagination-actions">
            <button className="gd-btn sm" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}>
              上一页
            </button>
            <span>{currentPage} / {pageCount}</span>
            <button className="gd-btn sm" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>
              下一页
            </button>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
