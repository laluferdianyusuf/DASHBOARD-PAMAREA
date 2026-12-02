import { useMutation, useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  downloadPatrolHistoryExport,
  exportPatrolHistoryExcel,
  exportPatrolHistoryExcelByFilter,
  ExportPatrolHistoryPayload,
  getPatrolHistoryExportStatus,
  getPatrolHistoryGroupedByUser,
  PatrolHistoryExportJob,
  startPatrolHistoryExport,
} from "../../services/patrol/patrol-history.service";

import type {
  PatrolHistoryGroupedByUserParams,
  PatrolHistoryQuery,
} from "../../types/patrol/patrol-history";

type ExportParams = Pick<
  PatrolHistoryQuery,
  "search" | "status" | "startDate" | "endDate"
>;

const POLL_INTERVAL_MS = 2000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

export const usePatrolHistoryGroupedByUser = (
  params: PatrolHistoryGroupedByUserParams = {},
) => {
  return useQuery({
    queryKey: ["patrol-history", "grouped-by-user", params],

    queryFn: () => getPatrolHistoryGroupedByUser(params),

    retry: false,

    staleTime: 30_000,
  });
};

export const usePatrolHistoryExportJob = () => {
  const [job, setJob] = useState<PatrolHistoryExportJob | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const runExport = useCallback(
    async (payload: ExportPatrolHistoryPayload): Promise<Blob | null> => {
      setIsExporting(true);

      try {
        let current = await startPatrolHistoryExport(payload);

        if (isMountedRef.current) setJob(current);

        while (
          current.status === "PENDING" ||
          current.status === "PROCESSING"
        ) {
          await sleep(POLL_INTERVAL_MS);

          if (!isMountedRef.current) return null;

          current = await getPatrolHistoryExportStatus(current.id);

          setJob(current);
        }

        if (current.status === "FAILED") {
          throw new Error(
            current.error ??
              "Gagal membuat laporan Excel. Silakan coba kembali.",
          );
        }

        return await downloadPatrolHistoryExport(current.id);
      } finally {
        if (isMountedRef.current) {
          setIsExporting(false);
          setJob(null);
        }
      }
    },
    [],
  );

  return { runExport, job, isExporting };
};

export const useExportPatrolHistory = () => {
  return useMutation({
    mutationFn: (payload: ExportPatrolHistoryPayload) =>
      exportPatrolHistoryExcelByFilter(payload),
  });
};

export const useExportPatrolHistoryExcel = () => {
  return useMutation({
    mutationFn: (params: ExportParams) => exportPatrolHistoryExcel(params),

    onSuccess: (blob) => {
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "data-patroli-pamarea.xlsx";

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    },

    onError: (error) => {
      console.error("Gagal mengekspor data patroli:", error);
    },
  });
};
