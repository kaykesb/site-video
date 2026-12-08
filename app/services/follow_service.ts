import db from '@adonisjs/lucid/services/db'

export default class FollowService {
  async summary(userId: number, viewerId: number) {
    const [followers, following, relationship, inverseRelationship] = await Promise.all([
      db.from('follows').where('following_id', userId).count('* as total').first(),
      db.from('follows').where('follower_id', userId).count('* as total').first(),
      db.from('follows').where('follower_id', viewerId).where('following_id', userId).first(),
      db.from('follows').where('follower_id', userId).where('following_id', viewerId).first(),
    ])
    return {
      followersCount: Number(followers.total),
      followingCount: Number(following.total),
      isFollowing: Boolean(relationship),
      followsYou: Boolean(inverseRelationship),
    }
  }
}
