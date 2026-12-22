-- Báo cáo nội dung AI sinh ra (chỉ thêm giá trị enum, không đụng dữ liệu cũ).
ALTER TYPE "ReportTargetType" ADD VALUE IF NOT EXISTS 'LESSON';
ALTER TYPE "ReportTargetType" ADD VALUE IF NOT EXISTS 'CARD';
