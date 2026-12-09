import { prisma } from "../../config/prisma.js";
import { AppError } from "../../lib/app-error.js";
import type { CreateActivityInput } from "./activities.schema.js";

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
      location: true,
      meetingUrl: true,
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
      location: true,
      meetingUrl: true,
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
      location: activity.location,
      meetingUrl: activity.meetingUrl,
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
      location: true,
      meetingUrl: true,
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
    location: activity.location,
    meetingUrl: activity.meetingUrl,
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
  title: string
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
    data: { title },
    select: {
      id: true,
      title: true,
      hostId: true,
      updatedAt: true
    }
  });
},

async deleteActivity(activityId: string, userId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw<
          { id: string; hostId: string }[]
        >`
          SELECT "id", "hostId"
          FROM "Activity"
          WHERE "id" = ${activityId}
          FOR UPDATE NOWAIT
        `;

        const activity = rows[0];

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

        return await tx.activity.delete({
          where: { id: activityId },
          select: {
            id: true,
            title: true,
            hostId: true
          }
        });
      },
      {
        isolationLevel: "ReadCommitted",
        maxWait: 5000,
        timeout: 10000
      }
    );
  } catch (error) {
    const dbError = error as {
      code?: string;
      meta?: {
        code?: string;
        driverAdapterError?: {
          cause?: {
            originalCode?: string;
          };
        };
      };
    };

    const postgresCode =
      dbError.meta?.driverAdapterError?.cause?.originalCode ??
      dbError.meta?.code;

    if (
      dbError.code === "P2010" &&
      postgresCode === "55P03"
    ) {
      throw new AppError(
        409,
        "ACTIVITY_BUSY",
        "This activity is currently being updated. Please try again."
      );
    }

    throw error;
  }
},

async joinActivity(activityId: string, userId: string) {
  try {
    return await prisma.$transaction(
      async (tx) => {

        // 1. Lock only this activity's row
        const rows = await tx.$queryRaw<
          {
            id: string;
            hostId: string;
            capacity: number;
            approvalRequired: boolean;
          }[]
        >`
          SELECT "id", "hostId", "capacity","approvalRequired"
          FROM "Activity"
          WHERE "id" = ${activityId}
          FOR UPDATE
        `;

        const activity = rows[0];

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
      },
      {
        isolationLevel: "ReadCommitted",
        maxWait: 5000,
        timeout: 10000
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

async leaveActivity(activityId: string, userId: string) {
  return prisma.$transaction(async (tx) => {

    // Lock the activity before changing participation
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id"
      FROM "Activity"
      WHERE "id" = ${activityId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      throw new AppError(
        404,
        "ACTIVITY_NOT_FOUND",
        "Activity not found"
      );
    }

    const result =
      await tx.activityParticipant.deleteMany({
        where: {
          activityId,
          userId
        }
      });

    if (result.count === 0) {
      throw new AppError(
        404,
        "PARTICIPATION_NOT_FOUND",
        "You have not joined this activity"
      );
    }
  }, {
    isolationLevel: "ReadCommitted",
    timeout: 10000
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
  return prisma.$transaction(
    async (tx) => {

      // 1. Fetch and lock activity when approving
      let activity: {
        id: string;
        hostId: string;
        capacity: number;
      } | null;

      if (status === "APPROVED") {
        const rows = await tx.$queryRaw<
          {
            id: string;
            hostId: string;
            capacity: number;
          }[]
        >`
          SELECT "id", "hostId", "capacity"
          FROM "Activity"
          WHERE "id" = ${activityId}
          FOR UPDATE
        `;

        activity = rows[0] ?? null;
      } else {
        // Rejection doesn't consume capacity,
        // so a row lock isn't required.
        activity = await tx.activity.findUnique({
          where: { id: activityId },
          select: {
            id: true,
            hostId: true,
            capacity: true
          }
        });
      }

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
    },
    {
      isolationLevel: "ReadCommitted",
      maxWait: 5000,
      timeout: 10000
    }
  );
},


}



