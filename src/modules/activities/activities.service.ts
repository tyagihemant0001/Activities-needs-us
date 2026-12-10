import { prisma } from "../../config/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AppError } from "../../lib/app-error.js";
import type {
  ActivityStatusValue,
  CreateActivityInput,
  UpdateActivityInput
} from "./activities.schema.js";

// ─── Shared helpers ──────────────────────────────────────────

// How long a request waits for another request's lock on the same activity.
// After that it gives up with 409 ACTIVITY_BUSY instead of waiting forever.
const ACTIVITY_LOCK_TIMEOUT = "3s";

// Lock one activity row for the rest of the transaction (SELECT ... FOR UPDATE).
// Every write that depends on the activity's state (join, leave, approve, delete,
// status change) takes this lock first, so they run one at a time per activity.
async function lockActivity(tx: Prisma.TransactionClient, activityId: string) {
  // is_local = true works like SET LOCAL: it ends with the transaction,
  // so it can't leak to other requests through the connection pool.
  await tx.$queryRaw`SELECT set_config('lock_timeout', ${ACTIVITY_LOCK_TIMEOUT}, true)`;

  const locked = await tx.$queryRaw<{ id: string }[]>`
    SELECT "id"
    FROM "Activity"
    WHERE "id" = ${activityId}
    FOR UPDATE
  `;

  if (locked.length === 0) {
    return null;
  }

  // We hold the lock now, so nobody can change the row before we commit.
  return tx.activity.findUnique({
    where: { id: activityId },
    select: {
      id: true,
      hostId: true,
      capacity: true,
      approvalRequired: true,
      status: true,
      startsAt: true,
      durationMinutes: true
    }
  });
}

// lock_timeout (and NOWAIT) raise Postgres error 55P03 "lock_not_available".
function isLockTimeout(error: unknown) {
  const dbError = error as {
    code?: string;
    meta?: {
      code?: string;
      driverAdapterError?: { cause?: { originalCode?: string } };
    };
  };

  const postgresCode =
    dbError.meta?.driverAdapterError?.cause?.originalCode ??
    dbError.meta?.code;

  return dbError.code === "P2010" && postgresCode === "55P03";
}

// Same transaction settings for every activity write, and a clean 409 on lock timeout.
async function inActivityTransaction<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  try {
    return await prisma.$transaction(work, {
      isolationLevel: "ReadCommitted",
      maxWait: 5000,
      timeout: 10000
    });
  } catch (error) {
    if (isLockTimeout(error)) {
      throw new AppError(
        409,
        "ACTIVITY_BUSY",
        "This activity is currently being updated. Please try again."
      );
    }

    throw error;
  }
}

// Rule D7: CANCELLED and COMPLETED are final. Nothing new can happen on them.
function assertActivityIsScheduled(status: ActivityStatusValue) {
  if (status === "CANCELLED") {
    throw new AppError(409, "ACTIVITY_CANCELLED", "This activity has been cancelled");
  }

  if (status === "COMPLETED") {
    throw new AppError(409, "ACTIVITY_COMPLETED", "This activity has already been completed");
  }
}

// The activity state machine: which status may move to which.
const STATUS_TRANSITIONS: Record<ActivityStatusValue, readonly ActivityStatusValue[]> = {
  SCHEDULED: ["CANCELLED", "COMPLETED"],
  CANCELLED: [],
  COMPLETED: []
};

// Older rows may have no start time or duration; then the end is unknown (null).
function activityEndTime(activity: { startsAt: Date | null; durationMinutes: number | null }) {
  if (!activity.startsAt || activity.durationMinutes === null) {
    return null;
  }

  return new Date(activity.startsAt.getTime() + activity.durationMinutes * 60_000);
}

// Rules D3 + D4: only the host and APPROVED participants may see private details
// (exact location, meeting link), and only while the activity is SCHEDULED.
// Shared by GET /meeting-link and GET /private-details, so the rules live in one place.
async function getPrivateDetails(
  activityId: string,
  userId: string,
  forbidden: { code: string; message: string }
) {
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    select: {
      hostId: true,
      status: true,
      location: true,
      meetingUrl: true,
      participants: {
        where: { userId, status: "APPROVED" },
        select: { id: true }
      }
    }
  });

  if (!activity) {
    throw new AppError(404, "ACTIVITY_NOT_FOUND", "Activity not found");
  }

  const isHost = activity.hostId === userId;
  const isApprovedParticipant = activity.participants.length > 0;

  if (!isHost && !isApprovedParticipant) {
    throw new AppError(403, forbidden.code, forbidden.message);
  }

  // Cancelled or completed: no private details for anyone, host included.
  assertActivityIsScheduled(activity.status);

  return {
    location: activity.location,
    meetingUrl: activity.meetingUrl
  };
}

// ─── Service ─────────────────────────────────────────────────

export const activitiesService = {
async createActivity(
    userId: string,
    data: CreateActivityInput
  ) {
    return prisma.activity.create({
    data: {
      title: data.title,
      description: data.description ?? null,
      location: data.location ?? null,
      areaLabel: data.areaLabel ?? null,
      meetingUrl: data.meetingUrl ?? null,
      category: data.category,
      mode: data.mode,
      capacity: data.capacity,

      startsAt: new Date(data.startsAt),
      durationMinutes: data.durationMinutes,
      
      approvalRequired: data.approvalRequired,
      

      hostId: userId
    },
    select: {
      id: true,
      title: true,
      description: true,
      category: true,
      mode: true,
      capacity: true,
      approvalRequired: true,
      startsAt: true,
      durationMinutes: true,
      // The creator is the host, so they may see their own private fields here
      location: true,
      areaLabel: true,
      meetingUrl: true,
      status: true,
      hostId: true,
      createdAt: true
    }
  });
},
async getallactivities() {
  const activities = await prisma.activity.findMany({
    select: {
      id: true,
      title: true,
      description: true,
      category:true,
      mode: true,
      startsAt: true,
      durationMinutes:true,
      // Public list: approximate area only, never the exact location (rule D3)
      areaLabel: true,
      status: true,
     approvalRequired: true,
      capacity: true,
      createdAt: true,
      host: {
        select: {
          id: true,
          name: true
        }
      },
      _count: {
        select: {
          participants: {
            where :{
              status: "APPROVED"
            }
          } 
        }
      }
    },
    orderBy: {
      createdAt: "desc"
    }
  });

  return activities.map((activity) => {
    const participantCount = activity._count.participants;

    return {
      id: activity.id,
      title: activity.title,
      description: activity.description,
      category: activity.category,
      mode: activity.mode,
      startsAt: activity.startsAt,
      durationMinutes: activity.durationMinutes,
      areaLabel: activity.areaLabel,
      status: activity.status,
      approvalRequired: activity.approvalRequired,
      capacity: activity.capacity,
      createdAt: activity.createdAt,
      host: activity.host,
      participantCount,
      availableSpots: Math.max(
        0,
        activity.capacity - participantCount
      )
    };
  });
},
async getActivityById(activityId: string) {
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    select: {
      id: true,
      title: true,
       description: true,
      category: true,
      mode: true,
      startsAt: true,
      durationMinutes: true,
      // Public detail: approximate area only, never the exact location (rule D3)
      areaLabel: true,
      status: true,
      approvalRequired: true,
      capacity: true,
      createdAt: true,
      host: {
        select: {
          id: true,
          name: true
        }
      },
      _count: {
        select: {
          participants: {
            where: {
              status: "APPROVED"
            }
          }
        }
      }
    }
  });

  if (!activity) {
    return null;
  }

  const participantCount = activity._count.participants;

  return {
    id: activity.id,
    title: activity.title,
    description: activity.description,
    category: activity.category,
    mode: activity.mode,
    startsAt: activity.startsAt,
    durationMinutes: activity.durationMinutes,
    areaLabel: activity.areaLabel,
    status: activity.status,
    approvalRequired: activity.approvalRequired,
    capacity: activity.capacity,
    createdAt: activity.createdAt,
    host: activity.host,
    participantCount,
    availableSpots: Math.max(
      0,
      activity.capacity - participantCount
    )
  };
},
async updateActivity(
  activityId: string,
  userId: string,
  data: UpdateActivityInput
) {
  const activity = await prisma.activity.findUnique({
    where: { id: activityId },
    select: { hostId: true }
  });

  if (!activity) {
    throw new AppError(
      404,
      "ACTIVITY_NOT_FOUND",
      "Activity not found"
    );
  }

  if (activity.hostId !== userId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "You are not authorized to update this activity"
    );
  }

  return prisma.activity.update({
    where: { id: activityId },
    // Only the fields that were sent are changed
    data: {
      ...(data.title !== undefined && { title: data.title }),
      ...(data.areaLabel !== undefined && { areaLabel: data.areaLabel })
    },
    select: {
      id: true,
      title: true,
      areaLabel: true,
      hostId: true,
      updatedAt: true
    }
  });
},
async deleteActivity(activityId: string, userId: string) {
  return inActivityTransaction(async (tx) => {
    // Waits (at most ACTIVITY_LOCK_TIMEOUT) for a join/leave in progress to finish,
    // instead of failing at once like NOWAIT did. Then it deletes everything.
    const activity = await lockActivity(tx, activityId);

    if (!activity) {
      throw new AppError(
        404,
        "ACTIVITY_NOT_FOUND",
        "Activity not found"
      );
    }

    if (activity.hostId !== userId) {
      throw new AppError(
        403,
        "FORBIDDEN",
        "Only the host can delete this activity"
      );
    }

    await tx.activityParticipant.deleteMany({
      where: { activityId }
    });

    return tx.activity.delete({
      where: { id: activityId },
      select: {
        id: true,
        title: true,
        hostId: true
      }
    });
  });
},
async joinActivity(activityId: string, userId: string) {
  try {
    return await inActivityTransaction(
      async (tx) => {

        // 1. Lock only this activity's row
        const activity = await lockActivity(tx, activityId);

        // 2. Check if activity exists
        if (!activity) {
          throw new AppError(
            404,
            "ACTIVITY_NOT_FOUND",
            "Activity not found"
          );
        }

        // 3. Host cannot join their own activity
        if (activity.hostId === userId) {
          throw new AppError(
            403,
            "HOST_CANNOT_JOIN",
            "You cannot join your own activity"
          );
        }

        // 3b. Cancelled or completed activities take no new participants
        assertActivityIsScheduled(activity.status);

            const participantStatus = activity.approvalRequired
          ? "PENDING"
          : "APPROVED";

        // 4. Check if user already joined
        const existing =
          await tx.activityParticipant.findUnique({
            where: {
              userId_activityId: {
                userId,
                activityId
              }
            }
          });

        if (existing?.status === "APPROVED") {
          throw new AppError(
            409,
            "ALREADY_JOINED",
            "You have already joined this activity"
          );
        }

        if (existing?.status === "PENDING") {
  throw new AppError(
    409,
    "JOIN_REQUEST_PENDING",
    "Your join request is awaiting approval"
  );
}

        // 5. Count participants
        const count =
          await tx.activityParticipant.count({
            where: { 
              activityId ,
               status:"APPROVED"
               }
          });

        // 6. Check available capacity
        if (count >= activity.capacity) {
          throw new AppError(
            409,
            "ACTIVITY_FULL",
            "No spots available"
          );
        }
        // if it already exists

        if (existing) {
          return await tx.activityParticipant.update({
            where: {
              id: existing.id
            },
            data: {
              status: participantStatus,
              joinedAt: new Date()
            },
            select: {
              id: true,
              userId: true,
              activityId: true,
              status: true,
              joinedAt: true
            }
          });
        }

        // 7. Add participant
        return await tx.activityParticipant.create({
          data: {
            userId,
            activityId,
           status: participantStatus
          },
          select: {
            id: true,
            userId: true,
            activityId: true,
            status:true,
            joinedAt: true
          }
        });
      }
    );
  } catch (error) {
    // Protect against concurrent duplicate joins
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new AppError(
        409,
        "ALREADY_JOINED",
        "You have already joined this activity"
      );
    }

    throw error;
  }
},
// APPROVED participant → leaves (frees one spot).
// PENDING participant → cancels the request (took no spot, so spots don't change).
// Spots are always counted from APPROVED rows, so deleting the row is all we need.
async leaveActivity(activityId: string, userId: string) {
  return inActivityTransaction(async (tx) => {

    // 1. Lock the activity, so a leave and a join/approval on it run one at a time
    const activity = await lockActivity(tx, activityId);

    if (!activity) {
      throw new AppError(
        404,
        "ACTIVITY_NOT_FOUND",
        "Activity not found"
      );
    }

    // 2. The host can't join their own activity, so they can't leave it either
    if (activity.hostId === userId) {
      throw new AppError(
        403,
        "HOST_CANNOT_LEAVE",
        "The host cannot leave their own activity"
      );
    }

    // 3. Read the participation again, inside the transaction
    const participation = await tx.activityParticipant.findUnique({
      where: {
        userId_activityId: { userId, activityId }
      },
      select: { id: true, status: true }
    });

    if (!participation) {
      throw new AppError(
        404,
        "PARTICIPATION_NOT_FOUND",
        "You have not joined this activity"
      );
    }

    // 4. A rejected request is history, not membership: keep the record
    if (participation.status === "REJECTED") {
      throw new AppError(
        409,
        "JOIN_REQUEST_REJECTED",
        "Your join request was rejected, so there is nothing to leave"
      );
    }

    // 5. Delete only if it is still APPROVED or PENDING. Rejecting a request doesn't
    //    lock the activity, so the host may have rejected it a moment ago: then 0 rows
    //    are deleted and the rejected record stays.
    const removed = await tx.activityParticipant.deleteMany({
      where: {
        id: participation.id,
        status: { in: ["APPROVED", "PENDING"] }
      }
    });

    if (removed.count === 0) {
      throw new AppError(
        409,
        "JOIN_REQUEST_REJECTED",
        "Your join request was rejected, so there is nothing to leave"
      );
    }
  });
},
async getPendingJoinRequests(activityId:string , userId:string){
  const activity =await prisma.activity.findUnique({
    where:{id:activityId},
    select:{
      id:true,
      hostId:true
    }
  });

   if (!activity) {
    throw new AppError(
      404,
      "ACTIVITY_NOT_FOUND",
      "Activity not found"
    );
  }

   if (activity.hostId !== userId) {
    throw new AppError(
      403,
      "FORBIDDEN",
      "Only the host can view join requests"
    );
  }
   const requests = await prisma.activityParticipant.findMany({
    where: {
      activityId,
      status: "PENDING"
    },
    orderBy: {
      joinedAt: "asc"
    },
    select: {
      id: true,
      status: true,
      joinedAt: true,
      user: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  return { requests };
},
async reviewJoinRequest(
  activityId: string,
  participantId: string,
  userId: string,
  status: "APPROVED" | "REJECTED"
) {
  return inActivityTransaction(
    async (tx) => {

      // 1. Fetch and lock activity when approving.
      //    Rejection doesn't consume capacity, so a row lock isn't required.
      const activity =
        status === "APPROVED"
          ? await lockActivity(tx, activityId)
          : await tx.activity.findUnique({
              where: { id: activityId },
              select: {
                id: true,
                hostId: true,
                capacity: true,
                status: true
              }
            });

      // 2. Check activity existence
      if (!activity) {
        throw new AppError(
          404,
          "ACTIVITY_NOT_FOUND",
          "Activity not found"
        );
      }

      // 3. Verify host ownership
      if (activity.hostId !== userId) {
        throw new AppError(
          403,
          "FORBIDDEN",
          "Only the host can review join requests"
        );
      }

      // 3b. Approving adds a participant: not allowed once cancelled or completed.
      //     Rejecting is still allowed, so old requests can be cleaned up.
      if (status === "APPROVED") {
        assertActivityIsScheduled(activity.status);
      }

      // 4. Find the participant request
      const request = await tx.activityParticipant.findFirst({
        where: {
          id: participantId,
          activityId
        },
        select: {
          id: true,
          status: true
        }
      });

      if (!request) {
        throw new AppError(
          404,
          "JOIN_REQUEST_NOT_FOUND",
          "Join request not found"
        );
      }

      // 5. Only pending requests can be reviewed
      if (request.status !== "PENDING") {
        throw new AppError(
          409,
          "REQUEST_ALREADY_REVIEWED",
          "This request has already been reviewed"
        );
      }

      // 6. Check capacity before approval
      if (status === "APPROVED") {
        const approvedCount =
          await tx.activityParticipant.count({
            where: {
              activityId,
              status: "APPROVED"
            }
          });

        if (approvedCount >= activity.capacity) {
          throw new AppError(
            409,
            "ACTIVITY_FULL",
            "No spots available"
          );
        }
      }

      // 7. Update only if the request is still pending
      const result = await tx.activityParticipant.updateMany({
        where: {
          id: participantId,
          activityId,
          status: "PENDING"
        },
        data: {
          status
        }
      });

      if (result.count === 0) {
        throw new AppError(
          409,
          "REQUEST_ALREADY_REVIEWED",
          "This request has already been reviewed"
        );
      }

      // 8. Return updated participant
      return tx.activityParticipant.findUnique({
        where: { id: participantId },
        select: {
          id: true,
          userId: true,
          activityId: true,
          status: true,
          joinedAt: true
        }
      });
    }
  );
},
async getActivityMeetingLink(activityId: string, userId: string) {
  const details = await getPrivateDetails(activityId, userId, {
    code: "MEETING_LINK_FORBIDDEN",
    message: "You are not allowed to access this meeting link"
  });

  if (!details.meetingUrl) {
    throw new AppError(
      404,
      "MEETING_LINK_NOT_AVAILABLE",
      "Meeting link is not available"
    );
  }

  return {
    meetingUrl: details.meetingUrl
  };
},
async getActivityPrivateDetails(activityId: string, userId: string) {
  // { location, meetingUrl }: either can be null (online vs. offline activity)
  return getPrivateDetails(activityId, userId, {
    code: "PRIVATE_DETAILS_FORBIDDEN",
    message: "You are not allowed to see this activity's private details"
  });
},
async updateActivityStatus(
  activityId: string,
  userId: string,
  nextStatus: ActivityStatusValue
) {
  return inActivityTransaction(async (tx) => {
    // Lock first: a join or approval already running finishes before the status changes,
    // and none can start until we commit.
    const activity = await lockActivity(tx, activityId);

    if (!activity) {
      throw new AppError(404, "ACTIVITY_NOT_FOUND", "Activity not found");
    }

    if (activity.hostId !== userId) {
      throw new AppError(403, "FORBIDDEN", "Only the host can change the activity status");
    }

    if (!STATUS_TRANSITIONS[activity.status].includes(nextStatus)) {
      throw new AppError(
        409,
        "INVALID_STATUS_TRANSITION",
        `An activity can't change from ${activity.status} to ${nextStatus}`
      );
    }

    // learningfile.md step 4.5: cancel only before the end, complete only after it.
    // If the end time is unknown (older rows), this check is skipped.
    const endsAt = activityEndTime(activity);

    if (endsAt) {
      const hasEnded = endsAt.getTime() <= Date.now();

      if (nextStatus === "CANCELLED" && hasEnded) {
        throw new AppError(409, "ACTIVITY_ALREADY_ENDED", "An activity can't be cancelled after it has ended");
      }

      if (nextStatus === "COMPLETED" && !hasEnded) {
        throw new AppError(409, "ACTIVITY_NOT_ENDED", "An activity can only be completed after it has ended");
      }
    }

    return tx.activity.update({
      where: { id: activityId },
      data: { status: nextStatus },
      select: {
        id: true,
        status: true,
        updatedAt: true
      }
    });
  });
},


}



